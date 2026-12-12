"use client";

import { Suspense, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  AtSign,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Heart,
  Lock,
  MailCheck,
  Menu,
  Search,
  ShoppingBag,
  Sparkles,
  User,
} from "lucide-react";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { mergeWishlistOnLogin } from "@/lib/wishlist/client-store";
import { safeRelativeRedirect } from "@/lib/security/serialization";

type AuthMode = "signin" | "otp" | "signup";

const MAILPIT_URL = process.env.NEXT_PUBLIC_MAILPIT_URL || "";

async function post(path: string, body: unknown) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = (await response.json()) as { ok: boolean; data?: Record<string, unknown>; error?: { message: string } };
  if (!response.ok || !result.ok) throw new Error(result.error?.message ?? "Could not complete the request.");
  return result.data ?? {};
}

function LoginFormContent() {
  const searchParams = useSearchParams();
  const nextValue = searchParams.get("next");
  const next = safeRelativeRedirect(nextValue);
  const reason = searchParams.get("reason");
  const initialReasonMessage =
    reason === "session-expired"
      ? "Your session expired. Sign in again to continue."
      : reason === "link-expired"
        ? "That confirmation link expired. Request a new OTP below."
        : "";

  const [mode, setMode] = useState<AuthMode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpPurpose, setOtpPurpose] = useState<"login_otp" | "signup_verify">("login_otp");
  const [otp, setOtp] = useState("");
  const [remaining, setRemaining] = useState(0);
  const [message, setMessage] = useState("");
  const [messageKind, setMessageKind] = useState<"error" | "info">("info");
  const [resetEmailSent, setResetEmailSent] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!remaining) return;
    const timer = window.setTimeout(() => setRemaining((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [remaining]);

  async function finalizeLogin(isAdmin: boolean) {
    if (isAdmin) {
      window.location.assign("/admin");
      return;
    }
    await Promise.all([
      fetch("/api/cart/merge", { method: "POST" }).catch(() => {}),
      mergeWishlistOnLogin().catch(() => {}),
    ]);
    window.dispatchEvent(new Event("vekara-cart-updated"));
    window.location.assign(next);
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await action();
    } catch (error) {
      setMessageKind("error");
      setMessage(error instanceof Error ? error.message : "Could not complete the request.");
    } finally {
      setBusy(false);
    }
  }

  async function passwordSignIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResetEmailSent(false);
    await run(async () => {
      const data = await post("/api/auth/login", { email, password });
      if (data.needs_verification) {
        setMode("otp");
        setOtpPurpose("signup_verify");
        setOtpSent(true);
        setRemaining(30);
        setMessageKind("info");
        setMessage("Please verify your email first. We sent a 6-digit OTP and confirmation link to your email.");
        return;
      }
      await finalizeLogin(Boolean(data.is_admin));
    });
  }

  async function createAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setResetEmailSent(false);
    await run(async () => {
      await post("/api/auth/signup", {
        full_name: name,
        email,
        password,
      });
      setMode("otp");
      setOtpPurpose("signup_verify");
      setOtpSent(true);
      setOtp("");
      setRemaining(30);
      setMessageKind("info");
      setMessage("Account created! Enter the 6-digit OTP sent to your email, or click the confirmation link.");
    });
  }

  async function sendEmailOtp(purpose: "login_otp" | "signup_verify" = otpPurpose) {
    setResetEmailSent(false);
    await run(async () => {
      await post("/api/auth/email-otp", { action: "send", email, purpose });
      setOtpSent(true);
      setRemaining(30);
      setMessageKind("info");
      setMessage("A 6-digit OTP and one-click confirmation link have been sent to your email.");
    });
  }

  async function verifyEmailOtp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await run(async () => {
      const data = await post("/api/auth/email-otp", {
        action: "verify",
        email,
        code: otp,
        purpose: otpPurpose,
      });
      await finalizeLogin(Boolean(data.is_admin));
    });
  }

  async function forgot() {
    if (!email.trim()) {
      setMessageKind("error");
      setMessage("Enter your email address above first, then click Forgot password.");
      return;
    }
    await run(async () => {
      await post("/api/auth/forgot-password", { email });
      setResetEmailSent(true);
      setMessageKind("info");
      setMessage("Password reset instructions (link & 6-digit OTP) sent to your email.");
    });
  }

  const displayMessage = message || initialReasonMessage;
  const activeKind: "error" | "info" =
    message ? messageKind : reason === "session-expired" || reason === "link-expired" ? "error" : "info";

  return (
    <div className="auth-split-form-box">
      <div className="auth-split-head">
        <h1>
          {mode === "signup"
            ? "Create your account"
            : mode === "otp"
              ? "Sign in with Email OTP"
              : "Sign in to your account"}
        </h1>
        <p className="auth-split-subline">
          {mode === "signup" ? (
            <>
              Already have an account?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setMessage("");
                }}
              >
                Sign in
              </button>
            </>
          ) : mode === "otp" ? (
            <>
              Prefer password?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("signin");
                  setOtpSent(false);
                  setOtp("");
                  setMessage("");
                }}
              >
                Use email &amp; password
              </button>
            </>
          ) : (
            <>
              New here?{" "}
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setMessage("");
                }}
              >
                Create an account
              </button>
            </>
          )}
        </p>
      </div>

      {mode === "otp" ? (
        <div className="auth-split-stack">
          <label className="auth-split-label">
            <span>Email address</span>
            <div className="auth-split-input-wrap">
              <AtSign size={16} className="auth-split-input-icon" aria-hidden="true" />
              <input
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
          </label>

          {displayMessage && (
            <p role="status" className={`auth-split-alert ${activeKind === "error" ? "is-error" : "is-info"}`}>
              {activeKind === "error" ? <AlertTriangle size={15} aria-hidden="true" /> : <MailCheck size={15} aria-hidden="true" />}
              <span>{displayMessage}</span>
            </p>
          )}

          {MAILPIT_URL && otpSent && (
            <a
              href={MAILPIT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-900 transition hover:border-neutral-950"
            >
              <span>Open Mailpit Virtual Mailbox ({MAILPIT_URL.replace(/^https?:\/\//, "")})</span>
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          )}

          {!otpSent ? (
            <button
              type="button"
              className="auth-split-submit"
              disabled={busy || !email.trim()}
              onClick={() => void sendEmailOtp("login_otp")}
            >
              {busy ? "Sending OTP…" : "Send 6-digit OTP to Email"}
            </button>
          ) : (
            <form onSubmit={(event) => void verifyEmailOtp(event)} className="auth-split-stack">
              <label className="auth-split-label">
                <span>Enter 6-digit Email OTP</span>
                <div className="auth-split-input-wrap">
                  <Lock size={16} className="auth-split-input-icon" aria-hidden="true" />
                  <input
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    required
                    placeholder="123456"
                    value={otp}
                    onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
                  />
                </div>
              </label>
              <button className="auth-split-submit" disabled={busy || otp.length !== 6} type="submit">
                {busy ? "Verifying…" : "Verify OTP & Sign in"}
              </button>
              <button
                type="button"
                className="auth-split-secondary-btn"
                disabled={busy || remaining > 0}
                onClick={() => void sendEmailOtp(otpPurpose)}
              >
                {remaining ? `Resend OTP in ${remaining}s` : "Resend OTP"}
              </button>
            </form>
          )}
        </div>
      ) : mode === "signup" ? (
        <form className="auth-split-stack" onSubmit={(event) => void createAccount(event)}>
          <label className="auth-split-label">
            <span>Full name</span>
            <div className="auth-split-input-wrap">
              <User size={16} className="auth-split-input-icon" aria-hidden="true" />
              <input
                autoComplete="name"
                required
                placeholder="Santhosh Kumar"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
          </label>
          <label className="auth-split-label">
            <span>Email address</span>
            <div className="auth-split-input-wrap">
              <AtSign size={16} className="auth-split-input-icon" aria-hidden="true" />
              <input
                type="email"
                autoComplete="email"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
          </label>
          <label className="auth-split-label">
            <span>Password</span>
            <div className="auth-split-input-wrap">
              <Lock size={16} className="auth-split-input-icon" aria-hidden="true" />
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                required
                placeholder="Min. 8 characters"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                className="auth-split-eye-btn"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>
            </div>
          </label>
          {displayMessage && (
            <p role="status" className={`auth-split-alert ${activeKind === "error" ? "is-error" : "is-info"}`}>
              {activeKind === "error" ? <AlertTriangle size={15} aria-hidden="true" /> : <CheckCircle2 size={15} aria-hidden="true" />}
              <span>{displayMessage}</span>
            </p>
          )}
          <button type="submit" className="auth-split-submit" disabled={busy}>
            {busy ? "Sending verification OTP…" : "Create account"}
          </button>
        </form>
      ) : (
        <form className="auth-split-stack" onSubmit={(event) => void passwordSignIn(event)}>
          <label className="auth-split-label">
            <span>Email address</span>
            <div className="auth-split-input-wrap">
              <AtSign size={16} className="auth-split-input-icon" aria-hidden="true" />
              <input
                type="email"
                autoComplete="username"
                required
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
          </label>

          <label className="auth-split-label">
            <span>Password</span>
            <div className="auth-split-input-wrap">
              <Lock size={16} className="auth-split-input-icon" aria-hidden="true" />
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                placeholder="Enter your password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              <button
                type="button"
                className="auth-split-eye-btn"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((value) => !value)}
              >
                {showPassword ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
              </button>
            </div>
          </label>

          {displayMessage && (
            <p role="status" className={`auth-split-alert ${activeKind === "error" ? "is-error" : "is-info"}`}>
              {activeKind === "error" ? <AlertTriangle size={15} aria-hidden="true" /> : <CheckCircle2 size={15} aria-hidden="true" />}
              <span>{displayMessage}</span>
            </p>
          )}

          {resetEmailSent && (
            <Link
              href={`/reset-password?email=${encodeURIComponent(email.trim())}`}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-900 transition hover:border-neutral-950"
            >
              <span>Enter 6-digit Reset OTP →</span>
            </Link>
          )}

          {MAILPIT_URL && (displayMessage.toLowerCase().includes("mailbox") || displayMessage.toLowerCase().includes("email")) && (
            <a
              href={MAILPIT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-900 transition hover:border-neutral-950"
            >
              <span>Open Mailpit Virtual Mailbox</span>
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          )}

          <button type="submit" className="auth-split-submit" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
          </button>

          <div className="auth-split-utility-links">
            <button type="button" onClick={() => void forgot()} disabled={busy}>
              Forgot password?
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("otp");
                setOtpPurpose("login_otp");
                setOtpSent(false);
                setOtp("");
                setMessage("");
              }}
            >
              <Sparkles size={13} aria-hidden="true" />
              <span>Sign in with Email OTP</span>
            </button>
          </div>
          <div className="auth-split-portal-row">
            <Link href="/admin/login">Store Administrator Portal →</Link>
            {MAILPIT_URL && (
              <a href={MAILPIT_URL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1">
                <span>Virtual Mailbox</span>
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            )}
          </div>
        </form>
      )}
    </div>
  );
}

export default function LoginPage() {
  return (
    <div className="auth-split-shell">
      <header className="auth-top-navbar">
        <div className="auth-top-navbar-inner">
          <div className="auth-nav-side">
            <Link href="/shop" className="auth-nav-icon" aria-label="Browse shop">
              <Menu size={19} aria-hidden="true" />
            </Link>
            <Link href="/search" className="auth-nav-icon" aria-label="Search products">
              <Search size={19} aria-hidden="true" />
            </Link>
          </div>

          <BrandLockup variant="color" className="auth-nav-lockup" />

          <div className="auth-nav-side is-right">
            <Link href="/account" className="auth-nav-icon" aria-label="My account">
              <User size={19} aria-hidden="true" />
            </Link>
            <Link href="/wishlist" className="auth-nav-icon" aria-label="Saved wishlist">
              <Heart size={19} aria-hidden="true" />
            </Link>
            <Link href="/cart" className="auth-nav-icon" aria-label="Shopping bag">
              <ShoppingBag size={19} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </header>

      <main className="auth-split-main">
        <section className="auth-split-media" aria-label="Vekara Showroom Editorial">
          <Image
            src="/images/auth-editorial.jpg"
            alt="Vekara tailored menswear editorial showcase"
            fill
            priority
            sizes="(max-width: 959px) 100vw, 50vw"
            className="object-cover object-center"
          />
          <div className="auth-split-scrim" aria-hidden="true" />
          <div className="auth-split-caption">
            <p className="auth-split-kicker">VEKARA MENSWEAR · ESTD 2021</p>
            <h2>
              Authentic fashion,
              <br />
              delivered with care.
            </h2>
          </div>
        </section>

        <section className="auth-split-pane" aria-label="Account sign in">
          <Suspense fallback={<div className="py-10 text-center text-sm text-[#6B7280]">Loading sign-in…</div>}>
            <LoginFormContent />
          </Suspense>
        </section>
      </main>
    </div>
  );
}
