import type { RequestHandler } from "express";

// IP-wide backstops. Auth actions invoked by the web server share one outbound
// IP, so account-specific limits live in the auth router instead.
// Use an edge/shared limiter when running multiple API instances.
const limits: Record<string, number> = {
  "auth.login": 300,
  "auth.register": 300,
  "auth.refresh": 300,
  "auth.forgot-password": 300,
  "auth.reset-password": 300,
  "auth.resend-verification": 300,
  "auth.verify-email": 300,
  "shares.get": 120,
};
const WINDOW_MS = 60_000;

export function createRequestGuard(webUrl: string, now = Date.now): RequestHandler {
  const counts = new Map<string, { count: number; expiresAt: number }>();
  const allowedOrigin = new URL(webUrl).origin;

  return (req, res, next) => {
    if (req.method === "POST") {
      const origin = req.get("origin");
      if ((origin && origin !== allowedOrigin) || (!origin && req.get("sec-fetch-site") === "cross-site")) {
        res.status(403).json({ error: "Origin not allowed" });
        return;
      }
    } else if (req.method !== "GET") {
      return next();
    }

    const paths = req.path.slice(1).split(",");
    const ip = req.ip ?? req.socket.remoteAddress ?? "unknown";
    const timestamp = now();
    if (counts.size > 10_000) {
      for (const [key, entry] of counts) {
        if (entry.expiresAt <= timestamp) counts.delete(key);
      }
    }

    for (const path of paths) {
      const max = limits[path];
      if (!max) continue;
      const key = `${ip}:${path}`;
      const current = counts.get(key);
      if (!current && counts.size >= 10_000) {
        res.setHeader("Retry-After", "60");
        res.status(429).json({ error: "Too many requests" });
        return;
      }
      const entry = current && current.expiresAt > timestamp
        ? current
        : { count: 0, expiresAt: timestamp + WINDOW_MS };
      entry.count += 1;
      counts.set(key, entry);
      if (entry.count > max) {
        res.setHeader("Retry-After", String(Math.ceil((entry.expiresAt - timestamp) / 1000)));
        res.status(429).json({ error: "Too many requests" });
        return;
      }
    }
    next();
  };
}
