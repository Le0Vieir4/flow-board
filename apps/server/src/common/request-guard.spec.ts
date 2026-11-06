import { afterEach, beforeEach, describe, expect, it } from "vitest";
import express from "express";
import type { Server } from "node:http";
import { createRequestGuard } from "./request-guard";

describe("public request guard", () => {
  let server: Server;
  let base: string;

  beforeEach(async () => {
    const app = express();
    app.use("/api/trpc", createRequestGuard("https://app.example.com"));
    app.use("/api/trpc", (_req, res) => res.json({ ok: true }));
    server = await new Promise<Server>((resolve) => {
      const listening = app.listen(0, "127.0.0.1", () => resolve(listening));
    });
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Expected a TCP port");
    base = `http://127.0.0.1:${address.port}/api/trpc/`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  it("allows the configured web origin and rejects other origins", async () => {
    const allowed = await fetch(`${base}auth.login`, {
      method: "POST", headers: { Origin: "https://app.example.com" },
    });
    expect(allowed.status).toBe(200);
    const denied = await fetch(`${base}auth.login`, {
      method: "POST", headers: { Origin: "https://other.example.com" },
    });
    expect(denied.status).toBe(403);
    const missingOrigin = await fetch(`${base}auth.login`, {
      method: "POST", headers: { "Sec-Fetch-Site": "cross-site" },
    });
    expect(missingOrigin.status).toBe(403);
  });

  it("limits batched public share reads and returns a retry interval", async () => {
    const responses = await Promise.all(Array.from({ length: 61 }, () =>
      fetch(`${base}shares.get,shares.get`, { method: "POST" }),
    ));
    expect(responses.slice(0, 60).every((res) => res.status === 200)).toBe(true);
    expect(responses[60].status).toBe(429);
    expect(responses[60].headers.get("retry-after")).toBe("60");
  });

  it("also limits GET requests for public shares", async () => {
    for (let attempt = 0; attempt < 120; attempt += 1) {
      const response = await fetch(`${base}shares.get`);
      expect(response.status).toBe(200);
    }
    expect((await fetch(`${base}shares.get`)).status).toBe(429);
  });
});
