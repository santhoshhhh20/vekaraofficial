export type SmtpEnvInput = {
  host?: string | null;
  port?: number | null;
  user?: string | null;
  pass?: string | null;
  fromEmail?: string | null;
  sendgridFromEmail?: string | null;
};

export type ResolvedSmtpConfig = {
  host: string;
  port: number;
  secure: boolean;
  requireTLS: boolean;
  rejectUnauthorized: boolean;
  auth: { user: string; pass: string } | null;
  fromEmail: string;
  isLocal: boolean;
};

const DEFAULT_VEKARA_FROM = "vekarabrandfactoryofficial@gmail.com";

export function isLocalSmtpHost(host: string): boolean {
  const normalized = host.trim().toLowerCase();
  return normalized === "127.0.0.1" || normalized === "localhost" || normalized === "::1";
}

export function normalizeSmtpPassword(host: string, rawPass: string): string {
  const trimmed = rawPass.trim();
  // Gmail App Passwords are often pasted in 4-character space-separated blocks (e.g. "abcd efgh ijkl mnop").
  if (host.trim().toLowerCase().includes("gmail.") && /^[a-z0-9]{4}(\s+[a-z0-9]{4}){3}$/i.test(trimmed)) {
    return trimmed.replace(/\s+/g, "");
  }
  return trimmed;
}

export function resolveDefaultSenderEmail(input: Pick<SmtpEnvInput, "fromEmail" | "user" | "sendgridFromEmail">): string {
  return (
    input.fromEmail?.trim() ||
    input.user?.trim() ||
    input.sendgridFromEmail?.trim() ||
    DEFAULT_VEKARA_FROM
  );
}

export function resolveSmtpTransportConfig(input: SmtpEnvInput): ResolvedSmtpConfig | null {
  const host = input.host?.trim() ?? "";
  if (!host) return null;

  const isLocal = isLocalSmtpHost(host);
  const rawPort = typeof input.port === "number" && Number.isInteger(input.port) && input.port > 0
    ? input.port
    : isLocal
      ? 1025
      : 465;

  const user = input.user?.trim() ?? "";
  const rawPass = input.pass ?? "";
  const pass = rawPass ? normalizeSmtpPassword(host, rawPass) : "";

  return {
    host,
    port: rawPort,
    secure: rawPort === 465,
    requireTLS: !isLocal && rawPort === 587,
    rejectUnauthorized: !isLocal,
    auth: user && pass ? { user, pass } : null,
    fromEmail: resolveDefaultSenderEmail(input),
    isLocal,
  };
}
