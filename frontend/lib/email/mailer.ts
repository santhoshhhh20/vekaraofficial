import "server-only";
import nodemailer from "nodemailer";
import sgMail from "@sendgrid/mail";
import { env } from "@/lib/env";
import {
  resolveDefaultSenderEmail,
  resolveSmtpTransportConfig,
} from "@/lib/email/smtp-config";

export type OutgoingEmail = {
  to: string;
  subject: string;
  html: string;
  text?: string;
  from?: string;
};

export type EmailDispatchResult = {
  provider: "smtp" | "sendgrid";
  providerStatus: string;
  providerMessageId?: string;
};

export function isEmailTransportConfigured(): boolean {
  return Boolean(
    env.SMTP_HOST ||
      (env.SENDGRID_API_KEY && env.SENDGRID_FROM_EMAIL),
  );
}

export function getDefaultFromEmail(): string {
  return resolveDefaultSenderEmail({
    fromEmail: env.SMTP_FROM_EMAIL,
    user: env.SMTP_USER,
    sendgridFromEmail: env.SENDGRID_FROM_EMAIL,
  });
}

function createSmtpTransporter() {
  const config = resolveSmtpTransportConfig({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
    fromEmail: env.SMTP_FROM_EMAIL,
    sendgridFromEmail: env.SENDGRID_FROM_EMAIL,
  });
  if (!config) return null;

  return nodemailer.createTransport({
    host: config.host,
    port: config.port,
    secure: config.secure,
    ...(config.requireTLS ? { requireTLS: true } : {}),
    ...(config.auth ? { auth: config.auth } : {}),
    tls: { rejectUnauthorized: config.rejectUnauthorized },
  });
}

export async function verifySmtpConnection(): Promise<boolean> {
  const transporter = createSmtpTransporter();
  if (!transporter) return false;
  await transporter.verify();
  return true;
}

export async function sendMail(input: OutgoingEmail): Promise<EmailDispatchResult> {
  const from = input.from || getDefaultFromEmail();
  const transporter = createSmtpTransporter();

  if (env.SENDGRID_API_KEY && env.SENDGRID_FROM_EMAIL) {
    try {
      sgMail.setApiKey(env.SENDGRID_API_KEY);
      await sgMail.send({
        to: input.to,
        from: env.SENDGRID_FROM_EMAIL,
        subject: input.subject,
        html: input.html,
        ...(input.text ? { text: input.text } : {}),
      });
      return { provider: "sendgrid", providerStatus: "accepted" };
    } catch (error) {
      if (!transporter) throw error;
    }
  }

  if (transporter) {
    const info = await transporter.sendMail({
      from: `Vekara Showroom <${from}>`,
      replyTo: from,
      to: input.to,
      subject: input.subject,
      html: input.html,
      ...(input.text ? { text: input.text } : {}),
    });

    return {
      provider: "smtp",
      providerStatus: "smtp_accepted",
      providerMessageId: info.messageId,
    };
  }

  throw new Error("Neither SMTP nor SendGrid is configured.");
}
