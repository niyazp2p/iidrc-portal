import axios, {
  AxiosHeaders,
  type InternalAxiosRequestConfig,
} from "axios";
import { API_BASE_URL, STORAGE_KEYS } from "@/lib/constants";
import { getDeviceLabel } from "@/lib/device";
import { useAuthStore } from "@/stores/authStore";
import type { TokenResponse } from "@/types/auth";
import { parseApiError } from "./errors";

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

const REFRESH_LOCK_NAME = "iidrc-token-refresh";
const REFRESH_LEASE_KEY = "iidrc_refresh_lease";
const REFRESH_LEASE_MS = 10_000;

const PUBLIC_PATHS = new Set([
  "/",
  "/login",
  "/register",
  "/borrower-login",
  "/forgot-password",
  "/reset-password",
]);

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
  timeout: 30_000,
});

// Separate bare client so token refresh never enters interceptor loops
export const refreshClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
  timeout: 15_000,
});

let inTabRefreshPromise: Promise<string | null> | null = null;
let storageListenerBound = false;

function bindCrossTabStorageListener() {
  if (storageListenerBound || typeof window === "undefined") return;
  storageListenerBound = true;
  window.addEventListener("storage", (event) => {
    if (
      event.key === STORAGE_KEYS.ACCESS_TOKEN ||
      event.key === STORAGE_KEYS.REFRESH_TOKEN
    ) {
      useAuthStore.getState().syncFromStorage();
    }
  });
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runWithCrossTabLock<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof window === "undefined") return fn();

  const nav = navigator as Navigator & {
    locks?: { request<R>(name: string, cb: () => Promise<R>): Promise<R> };
  };
  if (nav.locks?.request) {
    return nav.locks.request(REFRESH_LOCK_NAME, fn);
  }

  const ownerId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const deadline = Date.now() + REFRESH_LEASE_MS;

  while (Date.now() < deadline) {
    const raw = localStorage.getItem(REFRESH_LEASE_KEY);
    const expired = !raw || Number(raw.split(":")[0]) < Date.now();
    if (expired) {
      const token = `${Date.now() + REFRESH_LEASE_MS}:${ownerId}`;
      localStorage.setItem(REFRESH_LEASE_KEY, token);
      await sleep(25);
      if (localStorage.getItem(REFRESH_LEASE_KEY) === token) {
        try {
          return await fn();
        } finally {
          if (localStorage.getItem(REFRESH_LEASE_KEY) === token) {
            localStorage.removeItem(REFRESH_LEASE_KEY);
          }
        }
      }
    }
    await sleep(120);
  }

  return fn();
}

async function rotateRefreshTokenSafely(
  staleRefreshToken: string
): Promise<string | null> {
  return runWithCrossTabLock(async () => {
    const latestRefresh = localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
    const latestAccess = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);

    if (!latestRefresh) return null;

    if (latestRefresh !== staleRefreshToken && latestAccess) {
      useAuthStore.getState().setTokens(latestAccess, latestRefresh);
      return latestAccess;
    }

    try {
      const { data } = await refreshClient.post<TokenResponse>(
        "/auth/refresh",
        {
          refresh_token: latestRefresh,
          device_label: getDeviceLabel(),
        }
      );
      if (!data.access_token) return null;
      useAuthStore.getState().setTokens(data.access_token, data.refresh_token);
      return data.access_token;
    } catch {
      return null;
    }
  });
}

function redirectToLogin(reason: "expired" | "revoked") {
  useAuthStore.getState().clearSession();
  if (typeof window === "undefined") return;
  if (!PUBLIC_PATHS.has(window.location.pathname)) {
    window.location.assign(`/login?reason=${reason}`);
  }
}

bindCrossTabStorageListener();

apiClient.interceptors.request.use((config) => {
  const token =
    useAuthStore.getState().accessToken ??
    (typeof window !== "undefined"
      ? localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN)
      : null);

  if (token) {
    config.headers = AxiosHeaders.from(config.headers);
    config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = (error.config ?? {}) as RetryableConfig;
    const apiErr = parseApiError(error);

    if (apiErr.isTokenRevoked) {
      redirectToLogin("revoked");
      return Promise.reject(apiErr);
    }

    const url = typeof original.url === "string" ? original.url : "";
    const isPublicAuthCall =
      url.includes("/auth/login") ||
      url.includes("/auth/register") ||
      url.includes("/auth/refresh") ||
      url.includes("/auth/forgot-password") ||
      url.includes("/auth/reset-password") ||
      url.includes("/auth/borrower/");

    if (apiErr.isTokenExpired && !original._retry && !isPublicAuthCall) {
      const staleRefresh =
        useAuthStore.getState().refreshToken ??
        (typeof window !== "undefined"
          ? localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN)
          : null);

      if (!staleRefresh) {
        redirectToLogin("expired");
        return Promise.reject(apiErr);
      }

      original._retry = true;

      if (!inTabRefreshPromise) {
        inTabRefreshPromise = rotateRefreshTokenSafely(staleRefresh).finally(
          () => {
            inTabRefreshPromise = null;
          }
        );
      }

      const nextToken = await inTabRefreshPromise;
      if (nextToken) {
        original.headers = AxiosHeaders.from(original.headers);
        original.headers.set("Authorization", `Bearer ${nextToken}`);
        return apiClient(original);
      }

      redirectToLogin("expired");
    }

    return Promise.reject(apiErr);
  }
);