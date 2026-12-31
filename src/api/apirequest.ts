// api/apirequest.ts
import axios from "axios";
import type { AxiosRequestConfig } from "axios";
import {
  ACCESS_TOKEN_KEY,
  REFRESH_TOKEN_EXPIRATION,
  REFRESH_TOKEN_KEY,
} from "../utils/const.ts";
import { clearStoredProfileAvatarUrl } from "../utils/auth/storedProfileAvatar.ts";
import { notifyAccessTokenRefreshed } from "../utils/auth/accessTokenEvents.ts";
import { notifyAdminApiActivity } from "../utils/auth/adminIdleSessionEvents.ts";
import { authErrFields, authLog } from "../utils/auth/authLog.ts";
import {
  adoptRotatedSession,
  waitForRotatedSession,
  withRefreshLock,
} from "../utils/auth/sharedRefresh.ts";
import { getOrCreateDeviceId } from "../utils/auth/deviceId.ts";
import {
  buildLoginRedirectUrl,
  rememberLogoutReason,
  type LogoutReason,
} from "../utils/auth/logoutReason.ts";
import { scheduleAutoLogout } from "../utils/auth/tokenExpiryScheduler.ts";
import type { RefreshRequest, RefreshResponse } from "./orvalModelShim";

let refreshPromise: Promise<string> | null = null;
declare const __VITE_API_DEV_ORIGIN__: string;

/** Only these refresh failures should end the browser session (logout). */
export function shouldLogoutOnRefreshError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const e = err as { name?: string; message?: string; response?: { status?: number } };
  if (e.message === "No refresh token") return true;
  if (e.name === "RefreshAuthFailure") return true;
  const st = e.response?.status;
  return st === 401 || st === 403;
}

export interface Config {
  defaultRefreshInterval: number;
  apiBaseUrl?: string;
}

export type ApiResponse<T> = {
  success: boolean;
  data: T;
  errorMessage?: string | null;
};

let API_BASE_URL: string | null = null;
let WS_BASE_URL: string | null = null;
let configPromise: Promise<Config> | null = null;

// Helper: detect auth endpoints to avoid redirect loops
const isAuthEndpoint = (u: string) => /\/api\/auth(\/|$)/i.test(u);

export const apiRequest = async <T>(
    method: "get" | "head" | "post" | "put" | "delete" | "patch",
    url: string,
    config: AxiosRequestConfig = {},
    skipAuth: boolean = false,
): Promise<ApiResponse<T>> => {
  await ensureApiBaseUrl();

  const token = localStorage.getItem(ACCESS_TOKEN_KEY);

  // If token is required but missing -> soft logout (no reload loop)
  if (!token && !skipAuth && !isAuthEndpoint(url)) {
    authLog("apiRequest: no access token, redirecting to login", { url, method });
    softLogout("missingToken");
    throw new Error("User is not authenticated");
  }

  // Build headers safely: add Authorization only if token exists AND not skipAuth
  const authHeader = !skipAuth && token ? { Authorization: `Bearer ${token}` } : {};
  const deviceHeader = { "X-Device-Id": getOrCreateDeviceId() };

  try {
    const response = await axios({
      method,
      url: `${API_BASE_URL}${url}`,
      ...config,
      headers: {
        ...config.headers,
        ...deviceHeader,
        ...authHeader,
      },
    });

    if (!skipAuth && token) {
      notifyAdminApiActivity();
    }

    return response.data as ApiResponse<T>;
  } catch (error: unknown) {
    const status = axios.isAxiosError(error) ? error.response?.status : undefined;
    const pathname = window.location.pathname;

    const shouldTryRefresh =
        status === 401 &&
        !skipAuth &&
        !isAuthEndpoint(url) &&
        pathname !== "/login";

    if (shouldTryRefresh) {
      authLog("apiRequest: 401, attempting token refresh", { url, method, pathname });
      try {
        const newToken = await getOrCreateRefresh();

        authLog("apiRequest: refresh OK, retrying request", { url, method });

        // Reschedule JWT expiry timer (avoids stale timer if login ever stays in SPA without full reload)
        scheduleAutoLogout(newToken);

        const retryResponse = await axios({
          method,
          url: `${API_BASE_URL}${url}`,
          ...config,
          headers: {
            ...config.headers,
            "X-Device-Id": getOrCreateDeviceId(),
            Authorization: `Bearer ${newToken}`,
          },
        });

        notifyAdminApiActivity();
        return retryResponse.data as ApiResponse<T>;
      } catch (refreshErr) {
        authLog("apiRequest: refresh failed after 401", {
          ...authErrFields(refreshErr),
          willLogout: shouldLogoutOnRefreshError(refreshErr),
          url,
          method,
        });
        if (shouldLogoutOnRefreshError(refreshErr)) {
          logout("refreshRejected");
        }
        throw error;
      }
    }

    throw error;
  }
};

export const fetchConfig = async (): Promise<Config> => {
  if (configPromise) return configPromise;

  configPromise = (async () => {
    const response = await fetch("/config.json");
    const cfg: Config = await response.json();

    const origin = window.location.origin;
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.host;

    // Prefer config value if present; in dev, allow direct backend origin injected from Vite config.
    const devApiBase = typeof __VITE_API_DEV_ORIGIN__ === "string" ? __VITE_API_DEV_ORIGIN__.trim() : "";
    API_BASE_URL = cfg.apiBaseUrl ?? (devApiBase || origin);
    WS_BASE_URL = `${protocol}//${host}`;

    return {
      ...cfg,
      apiBaseUrl: API_BASE_URL ?? undefined,
    };
  })();

  return configPromise;
};

export const ensureApiBaseUrl = async () => {
  if (!API_BASE_URL || !WS_BASE_URL) {
    await fetchConfig();
  }
};

/** Absolute API origin (trailing slash stripped) for authenticated fetches outside `apiRequest` (e.g. blob URLs for `<img>`). */
export const getApiBaseUrlResolved = async (): Promise<string> => {
  await ensureApiBaseUrl();
  if (!API_BASE_URL) throw new Error("API base URL is not configured");
  return API_BASE_URL.replace(/\/+$/, "");
};

let loginRedirectStarted = false;

/** True after the first forced login redirect in this tab (SPA must not Navigate with a different reason). */
export function isLoginRedirectInProgress(): boolean {
  return loginRedirectStarted;
}

/** @internal Resets module redirect guard between Vitest cases. */
export function resetLoginRedirectGuardForTests(): void {
  loginRedirectStarted = false;
}

function redirectToLogin(reason?: LogoutReason): void {
  clearAuthStorage();
  if (loginRedirectStarted || window.location.pathname === "/login") {
    return;
  }
  loginRedirectStarted = true;
  if (reason) {
    rememberLogoutReason(reason);
  }
  authLog("redirectToLogin", { reason: reason ?? "voluntary", pathname: window.location.pathname });
  const returnTo = `${window.location.pathname}${window.location.search}`;
  window.location.assign(buildLoginRedirectUrl({ returnPath: returnTo, reason }));
}

export const logout = (reason?: LogoutReason) => {
  redirectToLogin(reason);
};

const softLogout = (reason: LogoutReason = "missingToken") => {
  redirectToLogin(reason);
};

function clearAuthStorage(): void {
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_EXPIRATION);
  clearStoredProfileAvatarUrl();
}

export const getWebSocketUrlForBackgroundService = async (): Promise<string> => {
  await ensureApiBaseUrl();
  if (!WS_BASE_URL) throw new Error("WebSocket base URL is not set");

  const token = localStorage.getItem(ACCESS_TOKEN_KEY);
  if (!token) {
    logout("missingToken");
    throw new Error("User is not authenticated");
  }

  return `${WS_BASE_URL}/api/open-vpn-servers/status-stream?access_token=${encodeURIComponent(
      token,
  )}`;
};

const REFRESH_TIMEOUT_MS = 30_000;

/** `tokenBeforeLock`: the refresh token this tab held before queuing for the shared lock. */
const refreshAccessToken = async (tokenBeforeLock: string | null): Promise<string> => {
  await ensureApiBaseUrl();

  const adopted = adoptRotatedSession(tokenBeforeLock);
  if (adopted) {
    authLog("refreshAccessToken: another tab already refreshed — using its session");
    notifyAccessTokenRefreshed();
    return adopted;
  }

  const refreshToken = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!refreshToken) {
    authLog("refreshAccessToken: abort — no refresh token in storage");
    throw new Error("No refresh token");
  }

  const body: RefreshRequest = {
    refreshToken,
    userAgent: navigator.userAgent,
    deviceId: getOrCreateDeviceId(),
  };

  try {
    // IMPORTANT: raw axios call (do not call apiRequest / ogmMutator here)
    const resp = await axios.post<ApiResponse<RefreshResponse>>(
        `${API_BASE_URL}/api/auth/refresh`,
        body,
        {
          // Other tabs queue behind this request, so it must not hang forever.
          timeout: REFRESH_TIMEOUT_MS,
          headers: {
            "Content-Type": "application/json",
            "X-Device-Id": body.deviceId ?? getOrCreateDeviceId(),
          },
        },
    );

    const payload = resp.data;
    const data = payload?.data;

    const newAccess = data?.token;
    if (!payload?.success || !newAccess) {
      authLog("refreshAccessToken: API returned failure envelope", {
        success: payload?.success,
        errorMessage: payload?.errorMessage ?? null,
      });
      const e = new Error(payload?.errorMessage ?? "Refresh failed");
      e.name = "RefreshAuthFailure";
      throw e;
    }

    localStorage.setItem(ACCESS_TOKEN_KEY, newAccess);

    const newRefresh = data?.refreshToken;
    if (newRefresh) {
      localStorage.setItem(REFRESH_TOKEN_KEY, newRefresh);
    }

    const newRefreshExp = data?.refreshExpiration;
    if (newRefreshExp) {
      localStorage.setItem(REFRESH_TOKEN_EXPIRATION, newRefreshExp);
    }

    notifyAccessTokenRefreshed();
    authLog("refreshAccessToken: success, new access token stored");
    return newAccess;
  } catch (err) {
    authLog("refreshAccessToken: error", authErrFields(err));
    // A rejection can simply mean another tab rotated this token first.
    if (shouldLogoutOnRefreshError(err)) {
      const winner = await waitForRotatedSession(refreshToken);
      if (winner) {
        authLog("refreshAccessToken: rejected, but another tab refreshed — using its session");
        notifyAccessTokenRefreshed();
        return winner;
      }
    }
    throw err;
  }
};

// Ensures only one refresh in parallel: per tab by the promise, across tabs by the lock
const getOrCreateRefresh = (): Promise<string> => {
  if (!refreshPromise) {
    const tokenBeforeLock = localStorage.getItem(REFRESH_TOKEN_KEY);
    refreshPromise = withRefreshLock(() => refreshAccessToken(tokenBeforeLock)).finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

/** @internal Clears in-flight refresh between Vitest cases. */
export function resetRefreshPromiseForTests(): void {
  refreshPromise = null;
}

/** Single-flight refresh (same promise if multiple callers during 401). Safe when access JWT expired but refresh token still valid. */
export const refreshSessionTokens = (): Promise<string> => getOrCreateRefresh();