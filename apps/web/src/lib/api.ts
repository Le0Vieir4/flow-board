export function getApiUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";
}

function getServerApiUrl(): string {
  return process.env.API_INTERNAL_URL ?? getApiUrl();
}

export class TrpcRequestError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = "TrpcRequestError";
    this.code = code;
  }
}

let refreshPromise: Promise<boolean> | null = null;

async function requestTokenRefresh(): Promise<boolean> {
  try {
    const res = await fetch(`${getApiUrl()}/trpc/auth.refresh`, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function refreshAccessToken(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = requestTokenRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
}

const NO_RETRY_METHODS = new Set(["auth.refresh", "auth.login", "auth.register", "auth.logout"]);

export async function trpcFetch<T>(
  method: string,
  params?: unknown,
  init?: RequestInit,
): Promise<{ res: Response; result: T }> {
  const apiUrl = typeof window === "undefined" ? getServerApiUrl() : getApiUrl();
  const request = () =>
    fetch(`${apiUrl}/trpc/${method}`, {
      ...init,
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
      body: JSON.stringify(params ?? {}),
      cache: "no-store",
    });

  let res = await request();
  if (res.status === 401 && typeof window !== "undefined" && !NO_RETRY_METHODS.has(method)) {
    if (await refreshAccessToken()) res = await request();
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    throw new TrpcRequestError(
      json.error?.message ?? `tRPC ${method} failed (${res.status})`,
      json.error?.data?.code,
    );
  }
  return { res, result: json.result?.data as T };
}
