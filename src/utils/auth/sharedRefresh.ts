import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from "../const";
import { getTokenExpiration } from "./jwt";

/**
 * All tabs share one rotating refresh token, and their expiry timers fire together.
 * These helpers keep two tabs from spending the same token and signing each other out.
 */

const REFRESH_LOCK_NAME = "datagate.auth.refresh";

/** How long a rejected tab waits for the winning tab to store the rotated tokens. */
export const ROTATION_WAIT_MS = 3_000;
const ROTATION_POLL_MS = 100;

/** Web Locks exist only in secure contexts; without them the rejection fallback applies. */
export function withRefreshLock<T>(work: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== "undefined" ? navigator.locks : undefined;
  if (!locks) return work();
  return locks.request(REFRESH_LOCK_NAME, work) as Promise<T>;
}

/** Access token stored by another tab after it rotated `previousRefresh`, if still valid. */
export function adoptRotatedSession(previousRefresh: string | null): string | null {
  const refresh = localStorage.getItem(REFRESH_TOKEN_KEY);
  if (!previousRefresh || !refresh || refresh === previousRefresh) return null;

  const access = localStorage.getItem(ACCESS_TOKEN_KEY);
  if (!access) return null;
  try {
    return getTokenExpiration(access).expiresInMs > 0 ? access : null;
  } catch {
    return null;
  }
}

export async function waitForRotatedSession(sentRefresh: string): Promise<string | null> {
  for (let waited = 0; ; waited += ROTATION_POLL_MS) {
    const adopted = adoptRotatedSession(sentRefresh);
    // Storage already cleared: a real sign-out, nothing to wait for.
    if (adopted || !localStorage.getItem(REFRESH_TOKEN_KEY) || waited >= ROTATION_WAIT_MS) {
      return adopted;
    }
    await new Promise((resolve) => window.setTimeout(resolve, ROTATION_POLL_MS));
  }
}
