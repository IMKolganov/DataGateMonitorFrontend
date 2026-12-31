import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import axios from "axios";
import { ACCESS_TOKEN_KEY, REFRESH_TOKEN_KEY } from "../const";
import { ROTATION_WAIT_MS } from "./sharedRefresh";

function jwt(expiresInSec: number): string {
  const part = (value: object) => btoa(JSON.stringify(value));
  return `${part({ alg: "HS256" })}.${part({ exp: Math.floor(Date.now() / 1000) + expiresInSec })}.sig`;
}

/** Each call imports a fresh module: its own single-flight promise, like a separate tab. */
async function openTab() {
  vi.resetModules();
  return import("../../api/apirequest");
}

function store(access: string, refresh: string): void {
  localStorage.setItem(ACCESS_TOKEN_KEY, access);
  localStorage.setItem(REFRESH_TOKEN_KEY, refresh);
}

function serialLocks() {
  let queue: Promise<unknown> = Promise.resolve();
  return {
    request: (_name: string, work: () => Promise<unknown>) => {
      const result = queue.then(work);
      queue = result.catch(() => {});
      return result;
    },
  };
}

const rejected = Object.assign(new Error("Refresh token is revoked."), { response: { status: 401 } });

describe("token refresh with several tabs", () => {
  beforeEach(() => {
    localStorage.clear();
    store(jwt(-1), "refresh-1");
    vi.stubGlobal("fetch", vi.fn(async () => ({ json: async () => ({ apiBaseUrl: "http://api.test" }) })));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, "locks");
    localStorage.clear();
  });

  it("sends one request when two tabs refresh at once", async () => {
    Object.defineProperty(navigator, "locks", { configurable: true, value: serialLocks() });
    const fresh = jwt(600);
    const post = vi.spyOn(axios, "post").mockResolvedValue({
      data: { success: true, data: { token: fresh, refreshToken: "refresh-2" } },
    });
    const first = await openTab();
    const second = await openTab();

    const tokens = await Promise.all([first.refreshSessionTokens(), second.refreshSessionTokens()]);

    expect(tokens).toEqual([fresh, fresh]);
    expect(post).toHaveBeenCalledTimes(1);
  });

  it("without Web Locks, a rejected tab waits for the winner's tokens", async () => {
    const fresh = jwt(600);
    vi.spyOn(axios, "post").mockRejectedValue(rejected);
    const tab = await openTab();
    vi.useFakeTimers();

    const result = tab.refreshSessionTokens();
    await vi.advanceTimersByTimeAsync(500);
    store(fresh, "refresh-2");
    await vi.advanceTimersByTimeAsync(200);

    await expect(result).resolves.toBe(fresh);
  });

  it("still fails when nobody else rotated the token", async () => {
    vi.spyOn(axios, "post").mockRejectedValue(rejected);
    const tab = await openTab();
    vi.useFakeTimers();

    const result = expect(tab.refreshSessionTokens()).rejects.toBe(rejected);
    await vi.advanceTimersByTimeAsync(ROTATION_WAIT_MS);

    await result;
  });
});
