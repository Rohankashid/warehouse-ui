import type {
  AuditorDashboardResponse,
  LoadPalletPayload,
  OperationResponse,
  ShuttleStatus,
  UserProfile,
  UserRole,
  WarehouseMapResponse,
} from "@/types";

declare const __APP_API_BASE_URL__: string;

const ACCESS_KEY = "wms_access_token";
const REFRESH_KEY = "wms_refresh_token";
const REQUEST_TIMEOUT_MS = 60_000;

export const API_BASE_URL =
  typeof __APP_API_BASE_URL__ !== "undefined"
    ? __APP_API_BASE_URL__
    : "http://127.0.0.1:8000";

export class ApiError extends Error {
  status: number;
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.data = data;
  }
}

type SessionExpiredListener = () => void;
let onSessionExpired: SessionExpiredListener | null = null;
let refreshInFlight: Promise<string | null> | null = null;

export function registerSessionExpiredHandler(
  listener: SessionExpiredListener | null
): void {
  onSessionExpired = listener;
}

export function getAccessToken(): string | null {
  return sessionStorage.getItem(ACCESS_KEY);
}

export async function getFreshAccessToken(): Promise<string | null> {
  const token = getAccessToken();
  if (!token) return null;
  try {
    const parts = token.split(".");
    if (parts.length === 3) {
      const payload = JSON.parse(atob(parts[1])) as { exp?: number };
      if (payload.exp && payload.exp * 1000 - Date.now() < 30_000) {
        return (await tryRefreshAccessToken()) ?? token;
      }
    }
  } catch {
    // ignore malformed JWT payload
  }
  return token;
}

export function setTokens(access: string, refresh: string): void {
  sessionStorage.setItem(ACCESS_KEY, access);
  sessionStorage.setItem(REFRESH_KEY, refresh);
}

export function clearTokens(): void {
  sessionStorage.removeItem(ACCESS_KEY);
  sessionStorage.removeItem(REFRESH_KEY);
}

function extractErrorMessage(data: unknown, fallback: string): string {
  if (!data || typeof data !== "object") return fallback;
  const record = data as Record<string, unknown>;
  if (typeof record.detail === "string") return record.detail;
  for (const val of Object.values(record)) {
    if (Array.isArray(val) && typeof val[0] === "string") return val[0];
    if (typeof val === "string") return val;
  }
  return fallback;
}

async function fetchWithTimeout(
  url: string,
  options: RequestInit
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  if (options.signal) {
    options.signal.addEventListener("abort", () => controller.abort(), {
      once: true,
    });
  }

  try {
    return await fetch(url, {
      ...options,
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError(
        "The request took too long to complete. Please try again in a moment.",
        408
      );
    }
    if (err instanceof TypeError) {
      throw new ApiError(
        "Service is temporarily unavailable. Please check your connection and try again.",
        503
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

async function tryRefreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  const refresh = sessionStorage.getItem(REFRESH_KEY);
  if (!refresh) return null;

  refreshInFlight = (async () => {
    try {
      const res = await fetchWithTimeout(`${API_BASE_URL}/api/auth/refresh/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refresh }),
      });
      if (!res.ok) {
        clearTokens();
        onSessionExpired?.();
        return null;
      }
      const json = (await res.json()) as { access?: string };
      if (json.access) {
        sessionStorage.setItem(ACCESS_KEY, json.access);
        return json.access;
      }
      clearTokens();
      onSessionExpired?.();
      return null;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  retryOnAuth = true
): Promise<T> {
  const token = getAccessToken();
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await fetchWithTimeout(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401 && retryOnAuth && sessionStorage.getItem(REFRESH_KEY)) {
    const newAccess = await tryRefreshAccessToken();
    if (newAccess) {
      return request<T>(path, options, false);
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await res.json().catch(() => null)
    : await res.text().catch(() => null);

  if (!res.ok) {
    if (res.status === 429) {
      const retryAfter = res.headers.get("Retry-After");
      const waitHint = retryAfter
        ? `Please wait ${retryAfter} seconds and try again.`
        : "Please wait a moment and try again.";
      throw new ApiError(`Too many requests. ${waitHint}`, 429, data);
    }
    throw new ApiError(
      extractErrorMessage(data, `Request failed with status ${res.status}`),
      res.status,
      data
    );
  }

  return data as T;
}

export const api = {
  async login(
    username: string,
    password: string
  ): Promise<{ access: string; refresh: string; user: UserProfile }> {
    const res = await request<{
      access: string;
      refresh: string;
      user: UserProfile;
    }>(
      "/api/auth/login/",
      {
        method: "POST",
        body: JSON.stringify({ username, password }),
      },
      false
    );
    setTokens(res.access, res.refresh);
    return res;
  },

  getMe(): Promise<UserProfile> {
    return request<UserProfile>("/api/auth/me/");
  },

  getWarehouseMap(): Promise<WarehouseMapResponse> {
    return request<WarehouseMapResponse>("/api/warehouse/map/");
  },

  loadPallet(payload: LoadPalletPayload): Promise<OperationResponse> {
    return request<OperationResponse>("/api/warehouse/load/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  unloadPallet(location: string): Promise<OperationResponse> {
    return request<OperationResponse>("/api/warehouse/unload/", {
      method: "POST",
      body: JSON.stringify({ location }),
    });
  },

  getShuttleStatus(): Promise<ShuttleStatus> {
    return request<ShuttleStatus>("/api/shuttle/");
  },

  getAuditorDashboard(): Promise<AuditorDashboardResponse> {
    return request<AuditorDashboardResponse>("/api/dashboard/auditor/");
  },

  listUsers(): Promise<UserProfile[]> {
    return request<UserProfile[]>("/api/users/");
  },

  createUser(payload: {
    username: string;
    password: string;
    role: UserRole;
  }): Promise<UserProfile> {
    return request<UserProfile>("/api/users/", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  updateUser(
    userId: number,
    payload: { role?: UserRole; password?: string; is_active?: boolean }
  ): Promise<UserProfile> {
    return request<UserProfile>(`/api/users/${userId}/`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  deleteUser(userId: number): Promise<void> {
    return request<void>(`/api/users/${userId}/`, {
      method: "DELETE",
    });
  },
};
