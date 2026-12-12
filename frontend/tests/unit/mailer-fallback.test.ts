import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  sendgridSend: vi.fn(),
  setApiKey: vi.fn(),
  smtpSend: vi.fn(),
  env: {
    SENDGRID_API_KEY: "test-key",
    SENDGRID_FROM_EMAIL: "orders@example.com",
    SMTP_HOST: "smtp.example.com",
    SMTP_PORT: 465,
    SMTP_USER: "orders@example.com",
    SMTP_PASS: "test-password",
    SMTP_FROM_EMAIL: "orders@example.com",
  },
}));

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({ env: mocks.env }));
vi.mock("@sendgrid/mail", () => ({ default: { send: mocks.sendgridSend, setApiKey: mocks.setApiKey } }));
vi.mock("nodemailer", () => ({ default: { createTransport: () => ({ sendMail: mocks.smtpSend }) } }));

import { sendMail } from "@/lib/email/mailer";

const message = { to: "customer@example.com", subject: "Test", html: "<p>Test</p>" };

describe("transactional email provider fallback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.sendgridSend.mockResolvedValue(undefined);
    mocks.smtpSend.mockResolvedValue({ messageId: "smtp-id" });
  });

  it("uses SendGrid first without duplicate SMTP delivery", async () => {
    expect(await sendMail(message)).toMatchObject({ provider: "sendgrid" });
    expect(mocks.sendgridSend).toHaveBeenCalledOnce();
    expect(mocks.smtpSend).not.toHaveBeenCalled();
  });

  it("uses SMTP when SendGrid fails", async () => {
    mocks.sendgridSend.mockRejectedValueOnce(new Error("provider unavailable"));
    expect(await sendMail(message)).toMatchObject({ provider: "smtp", providerMessageId: "smtp-id" });
    expect(mocks.smtpSend).toHaveBeenCalledOnce();
  });
});
