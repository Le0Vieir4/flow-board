import { describe, expect, it } from "vitest";
import { createAccountRateLimiter } from "./account-rate-limit";

describe("account-specific rate limit", () => {
  it("isolates accounts and resets after the window", () => {
    let time = 1000;
    const limit = createAccountRateLimiter(() => time);
    limit("login", "person@example.com", 2);
    limit("login", "PERSON@example.com", 2);
    expect(() => limit("login", "person@example.com", 2)).toThrow("Try again later");
    expect(() => limit("login", "other@example.com", 2)).not.toThrow();
    time += 60_001;
    expect(() => limit("login", "person@example.com", 2)).not.toThrow();
  });
});
