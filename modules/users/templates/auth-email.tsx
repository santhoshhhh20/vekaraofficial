import { Body, Button, Container, Head, Heading, Hr, Html, Preview, Section, Text } from "@react-email/components";
import type { ReactElement } from "react";

export type AuthEmailPurpose = "signup_verify" | "login_otp" | "password_reset" | "email_change";

export function AuthEmail({
  purpose,
  otpCode,
  confirmUrl,
  recipientEmail,
}: {
  purpose: AuthEmailPurpose;
  otpCode: string;
  confirmUrl: string;
  recipientEmail: string;
}): ReactElement {
  const titleMap: Record<AuthEmailPurpose, string> = {
    signup_verify: "Confirm your Vekara account",
    login_otp: "Your Vekara sign-in OTP",
    password_reset: "Reset your Vekara password",
    email_change: "Confirm your new Vekara email",
  };

  const actionLabelMap: Record<AuthEmailPurpose, string> = {
    signup_verify: "Verify Email & Sign In",
    login_otp: "Verify & Sign In Now",
    password_reset: "Reset Password",
    email_change: "Confirm Email Change",
  };

  const title = titleMap[purpose];
  const actionLabel = actionLabelMap[purpose];

  return (
    <Html>
      <Head />
      <Preview>{`${title} · OTP ${otpCode}`}</Preview>
      <Body style={{ backgroundColor: "#ffffff", fontFamily: "'Plus Jakarta Sans', Arial, sans-serif", color: "#111827", margin: 0, padding: "24px 12px" }}>
        <Container style={{ backgroundColor: "#ffffff", border: "1px solid #e5e7eb", borderRadius: 12, margin: "0 auto", padding: 32, maxWidth: 540 }}>
          <Text style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.2em", textTransform: "uppercase", color: "#6b7280", margin: "0 0 8px" }}>
            VEKARA · MEN&apos;S MULTIBRAND SHOWROOM
          </Text>
          <Heading style={{ fontSize: 24, fontWeight: 700, lineHeight: "32px", color: "#111827", margin: "0 0 12px" }}>
            {title}
          </Heading>
          <Text style={{ fontSize: 14, lineHeight: "22px", color: "#374151", margin: "0 0 20px" }}>
            Use the 6-digit verification code below for <strong>{recipientEmail}</strong>, or click the button to confirm in one step. This code expires in 15 minutes.
          </Text>

          <Section style={{ backgroundColor: "#f9fafb", border: "1px solid #e5e7eb", borderRadius: 10, padding: "18px 20px", textAlign: "center", marginBottom: 22 }}>
            <Text style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.18em", textTransform: "uppercase", color: "#6b7280", margin: "0 0 6px" }}>
              ONE-TIME VERIFICATION CODE
            </Text>
            <Text style={{ fontFamily: "monospace", fontSize: 32, fontWeight: 700, letterSpacing: "0.28em", color: "#111827", margin: 0 }}>
              {otpCode}
            </Text>
          </Section>

          <Section style={{ textAlign: "center", marginBottom: 24 }}>
            <Button
              href={confirmUrl}
              style={{
                backgroundColor: "#111827",
                color: "#ffffff",
                fontSize: 14,
                fontWeight: 600,
                padding: "13px 28px",
                borderRadius: 9999,
                textDecoration: "none",
                display: "inline-block",
              }}
            >
              {actionLabel}
            </Button>
          </Section>

          <Text style={{ fontSize: 12, lineHeight: "18px", color: "#6b7280", margin: "0 0 12px", wordBreak: "break-all" }}>
            Verification link: {confirmUrl}
          </Text>

          <Hr style={{ borderColor: "#e5e7eb", margin: "20px 0 14px" }} />
          <Text style={{ fontSize: 12, color: "#6b7280", margin: 0 }}>
            If you didn&apos;t request this email, you can safely ignore it. · Vekara Showroom, Udumalpet
          </Text>
        </Container>
      </Body>
    </Html>
  );
}
