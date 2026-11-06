import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Logger, ServiceUnavailableException } from "@nestjs/common";
import { EmailService } from "./email.service";

const send = vi.hoisted(() => vi.fn());
vi.mock("resend", () => ({
  Resend: class {
    emails = { send };
  },
}));

const email = {
  to: "test@example.com",
  subject: "Verify your email",
  html: '<a href="https://example.com/verify?token=secret-token">Verify</a>',
};

describe("EmailService", () => {
  beforeEach(() => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("RESEND_API_KEY", "test-key");
    vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    vi.spyOn(Logger.prototype, "error").mockImplementation(() => undefined);
    send.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("accepts a successful provider response", async () => {
    send.mockResolvedValue({ data: { id: "message-id" }, error: null });
    await expect(new EmailService().send(email)).resolves.toBeUndefined();
  });

  it.each([
    { data: null, error: { message: "provider rejected" } },
    new Error("provider failed"),
  ])("rejects delivery failures without logging the email link", async (response) => {
    if (response instanceof Error) send.mockRejectedValue(response);
    else send.mockResolvedValue(response);

    await expect(new EmailService().send(email)).rejects.toThrow(ServiceUnavailableException);
    expect(JSON.stringify(vi.mocked(Logger.prototype.error).mock.calls)).not.toContain("secret-token");
  });

  it("rejects missing configuration in production without printing content", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    await expect(new EmailService().send(email)).rejects.toThrow(ServiceUnavailableException);
    expect(JSON.stringify(vi.mocked(Logger.prototype.warn).mock.calls)).not.toContain("secret-token");
  });
});
