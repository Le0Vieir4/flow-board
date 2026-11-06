import { TRPCError } from "@trpc/server";

const WINDOW_MS = 60_000;

export function createAccountRateLimiter(now = Date.now) {
  const attempts = new Map<string, { count: number; expiresAt: number }>();

  return (action: string, identity: string, max: number) => {
    const timestamp = now();
    if (attempts.size > 10_000) {
      for (const [key, value] of attempts) {
        if (value.expiresAt <= timestamp) attempts.delete(key);
      }
    }
    const key = `${action}:${identity.toLowerCase()}`;
    const current = attempts.get(key);
    if (!current && attempts.size >= 10_000) {
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Try again later" });
    }
    const entry = current && current.expiresAt > timestamp
      ? current
      : { count: 0, expiresAt: timestamp + WINDOW_MS };
    entry.count += 1;
    attempts.set(key, entry);
    if (entry.count > max) {
      throw new TRPCError({ code: "TOO_MANY_REQUESTS", message: "Try again later" });
    }
  };
}
