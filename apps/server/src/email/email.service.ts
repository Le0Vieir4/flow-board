import { Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import { Resend } from "resend";

export interface EmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly resend: Resend | null;
  private readonly fromEmail: string;

  constructor() {
    const apiKey = process.env.RESEND_API_KEY;
    this.fromEmail = process.env.RESEND_FROM_EMAIL ?? "noreply@flowboard.local";
    this.resend = apiKey ? new Resend(apiKey) : null;
    if (!this.resend) {
      this.logger.warn("RESEND_API_KEY not set — email delivery is unavailable");
    }
  }

  async send(input: EmailInput): Promise<void> {
    if (!this.resend) {
      if (process.env.NODE_ENV === "production") {
        throw new ServiceUnavailableException("Email delivery is unavailable");
      }
      this.logger.warn("Email delivery skipped in development (no RESEND_API_KEY)");
      return;
    }

    try {
      const { error } = await this.resend.emails.send({
        from: this.fromEmail,
        to: input.to,
        subject: input.subject,
        html: input.html,
        text: input.text,
      });
      if (error) throw new Error("Email provider rejected the request");
    } catch {
      this.logger.error("Email delivery failed");
      throw new ServiceUnavailableException("Email delivery failed");
    }
  }
}
