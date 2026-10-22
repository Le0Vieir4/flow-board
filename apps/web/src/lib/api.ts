export function getApiUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api";
}

export class TrpcRequestError extends Error {
  readonly code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = "TrpcRequestError";
    this.code = code;
  }
}

export async function trpcFetch<T>(
  method: string,
  params?: unknown,
  init?: RequestInit,
): Promise<{ res: Response; result: T }> {
  const res = await fetch(`${getApiUrl()}/trpc/${method}`, {
    ...init,
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    body: JSON.stringify(params ?? {}),
    cache: "no-store",
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) {
    throw new TrpcRequestError(
      json.error?.message ?? `tRPC ${method} failed (${res.status})`,
      json.error?.data?.code,
    );
  }
  return { res, result: json.result?.data as T };
}
