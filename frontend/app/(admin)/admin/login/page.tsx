"use client";

import { Suspense, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  AtSign,
  ExternalLink,
  Eye,
  EyeOff,
  Lock,
  MailCheck,
  Menu,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  User,
} from "lucide-react";
import { BrandLockup } from "@/components/brand/brand-lockup";

const MAILPIT_URL = process.env.NEXT_PUBLIC_MAILPIT_URL || "";

function AdminLoginForm() {
  const searchParams = useSearchParams();
  const nextParam = searchParams.get("next");
  const nextPath = nextParam?.startsWith("/admin") ? nextParam : "/admin";
  const reason = searchParams.get("reason");
  const initialReasonMessage =
    reason === "session-expired" ? "Administrator session expired after 12 hours. Sign in again." : "";

  const [mode, setMode] = useState<"password" | "otp">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);

  async function signIn(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setIsError(false);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = (await response.json()) as {
        ok: boolean;
        data?: { authenticated?: boolean; is_admin?: boolean };
        error?: { message?: string };
      };
      if (!response.ok || !result.ok) {
        throw new Error(result.error?.message ?? "Invalid email or password.");
      }
      if (!result.data?.is_admin) {
        throw new Error("This account does not have administrator permissions.");
      }
      window.location.assign(nextPath);
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function sendAdminOtp() {
    setBusy(true);
    setMessage("");
    setIsError(false);
    try {
      const response = await fetch("/api/auth/email-otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "send", email, purpose: "login_otp" }),
      });
      const result = (await response.json()) as { ok: boolean; error?: { message?: string } };
      if (!response.ok || !result.ok) throw new Error(result.error?.message ?? "Could not send OTP.");
      setOtpSent(true);
      setMessage("Admin 6-digit OTP and login link sent to your email.");
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "Could not send OTP.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyAdminOtp(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setIsError(false);
    try {
      const response = await fetch("/api/auth/email-otp", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "verify", email, code: otp, purpose: "login_otp" }),
      });
      const result = (await response.json()) as {
        ok: boolean;
        data?: { is_admin?: boolean };
        error?: { message?: string };
      };
      if (!response.ok || !result.ok) throw new Error(result.error?.message ?? "OTP rejected.");
      if (!result.data?.is_admin) throw new Error("This account does not have administrator permissions.");
      window.location.assign(nextPath);
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "OTP rejected.");
    } finally {
      setBusy(false);
    }
  }

  const displayMessage = message || initialReasonMessage;
  const activeError = message ? isError : reason === "session-expired";

  return (
    <div className="auth-split-form-box">
      <div className="auth-split-head">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1 text-[11px] font-semibold uppercase tracking-widest text-[#111827]">
          <ShieldCheck size={13} aria-hidden="true" />
          <span>Administrator Portal</span>
        </span>
        <h1 className="mt-3">{mode === "otp" ? "Admin Email OTP Sign In" : "Admin Portal Sign In"}</h1>
        <p className="auth-split-subline">
          Manage product cards, hero banners, and live orders.{" "}
          <Link href="/login">Customer sign in</Link>
        </p>
      </div>

      {mode === "otp" ? (
        <div className="auth-split-stack">
          <label className="auth-split-label">
            <span>Admin email</span>
            <div className="auth-split-input-wrap">
              <AtSign size={16} className="auth-split-input-icon" aria-hidden="true" />
              <input
                type="email"
                autoComplete="username"
                required
                placeholder="vekarabrandfactoryofficial@gmail.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </div>
          </label>

          {displayMessage && (
            <p role="status" className={`auth-split-alert ${activeError ? "is-error" : "is-info"}`}>
              {activeError ? <AlertTriangle size={15} aria-hidden="true" /> : <MailCheck size={15} aria-hidden="true" />}
              <span>{displayMessage}</span>
            </p>
          )}

          {MAILPIT_URL && otpSent && (
            <a
              href={MAILPIT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-900"
            >
              <span>Open Mailpit Virtual Mailbox</span>
              <ExternalLink size={13} aria-hidden="true" />
            </a>
          )}

          {!otpSent ? (
            <button type="button" className="auth-split-submit" disabled={busy || !email.trim()} onClick={() => void sendAdminOtp()}>
              {busy ? "Sending OTP…" : "Send 6-digit Admin OTP"}
            </button>
          ) : (
            <form className="auth-split-stack" onSubmit={(event) => void verifyAdminOtp(event)}>
              <label className="auth-split-label">
                <span>6-digit OTP</span>
                <div className="auth-split-input-wrap">
                  <Lock size={16} className="auth-split-input-icon" aria-hidden="true" />
                  <input
                    inputMode="numeric"
                    maxLength={6}
                    required
                    placeholder="123456"
                    value={otp}
                    onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))}
                  />
                </div>
              </label>
              <button className="auth-split-submit" type="submit" disabled={busy || otp.length !== 6}>
                {busy ? "Verifying…" : "Verify OTP & Open Dashboard"}
              </button>
            </form>
          )}

          <div className="auth-split-utility-links">
            <button type="button" onClick={() => { setMode("password"); setOtpSent(false); setMessage(""); }}>
              Use Email &amp; Password
            </button>
            <Link href="/">← Return to Storefront</Link>
          </div>
        </div>
      ) : (
        <form className="auth-split-stack" onSubmit={(event) => void signIn(event)}>
          <label className="auth-split-label">
            <span>Admin email</span>
            <div className="auth-split-input-wrap">
              <AtSign size={16} className="auth-split-input-icon" aria-hidden="true" />
              <input
                type="email"
                autoComplete="username"
                required
                placeholder="vekarabrandfactoryofficial@gmail.com"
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
                placeholder="Enter administrator password"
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
            <p role="status" className={`auth-split-alert ${activeError ? "is-error" : "is-info"}`}>
              {activeError ? <AlertTriangle size={15} aria-hidden="true" /> : <MailCheck size={15} aria-hidden="true" />}
              <span>{displayMessage}</span>
            </p>
          )}

          <button className="auth-split-submit" type="submit" disabled={busy}>
            {busy ? "Signing in…" : "Open Admin Dashboard"}
          </button>

          <div className="auth-split-utility-links">
            <button type="button" onClick={() => { setMode("otp"); setMessage(""); }}>
              <Sparkles size={13} aria-hidden="true" />
              <span>Admin Email OTP</span>
            </button>
            <Link href="/login">Customer Sign In →</Link>
          </div>
        </form>
      )}
    </div>
  );
}

export default function AdminLoginPage() {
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
            alt="Vekara menswear editorial showcase"
            fill
            priority
            sizes="(max-width: 959px) 100vw, 50vw"
            className="object-cover object-center"
          />
          <div className="auth-split-scrim" aria-hidden="true" />
          <div className="auth-split-caption">
            <p className="auth-split-kicker">VEKARA OPERATIONS · ADMIN PORTAL</p>
            <h2>
              Curated catalog,
              <br />
              real-time fulfillment.
            </h2>
          </div>
        </section>

        <section className="auth-split-pane" aria-label="Administrator sign in">
          <Suspense fallback={<div className="py-10 text-center text-sm text-[#6B7280]">Loading portal…</div>}>
            <AdminLoginForm />
          </Suspense>
        </section>
      </main>
    </div>
  );
}
