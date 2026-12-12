"use client";

import Link from "next/link";
import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, KeyRound } from "lucide-react";
import { BrandMark } from "@/components/brand/brand-mark";

function ResetPasswordContent() {
  const searchParams = useSearchParams();
  const tokenFromLink = searchParams.get("token")?.trim() ?? "";
  const emailFromQuery = searchParams.get("email")?.trim() ?? "";

  const [email, setEmail] = useState(emailFromQuery);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setIsError(false);
    try {
      const payload = tokenFromLink
        ? { token: tokenFromLink, password }
        : { email, code, password };
      const response = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { ok: boolean; error?: { message: string } };
      if (!response.ok || !data.ok) throw new Error(data.error?.message ?? "Could not reset password.");
      setMessage("Password updated. You can now sign in with your new password.");
    } catch (error) {
      setIsError(true);
      setMessage(error instanceof Error ? error.message : "Could not reset password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md rounded-2xl border border-neutral-200 bg-white p-8 shadow-sm">
      <Link href="/login" className="mb-6 inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-neutral-900">
        <ArrowLeft size={14} aria-hidden="true" /> Back to Sign In
      </Link>
      <div className="mb-6 flex items-center gap-3">
        <BrandMark variant="navy" title="Vekara emblem" className="h-10 w-6" />
        <div>
          <p className="eyebrow">Account Recovery</p>
          <h1 className="text-2xl font-bold text-neutral-950">Set a new password</h1>
        </div>
      </div>
      <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
        {!tokenFromLink && (
          <>
            <label className="block text-sm font-medium text-neutral-900">
              <span>Email address</span>
              <input
                type="email"
                required
                className="store-input mt-1 w-full"
                placeholder="you@example.com"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
              />
            </label>
            <label className="block text-sm font-medium text-neutral-900">
              <span>6-digit OTP from email</span>
              <input
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                className="store-input mt-1 w-full"
                placeholder="123456"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))}
              />
            </label>
          </>
        )}
        <label className="block text-sm font-medium text-neutral-900">
          <span>New password (min. 8 characters)</span>
          <input
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            className="store-input mt-1 w-full"
            placeholder="Enter new password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>
        <button
          className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-full bg-neutral-950 px-6 text-sm font-semibold text-white transition hover:bg-[#6D001A] disabled:opacity-50"
          disabled={busy}
          type="submit"
        >
          <KeyRound size={15} aria-hidden="true" />
          <span>{busy ? "Updating…" : "Update password"}</span>
        </button>
        {message && (
          <div role="status" className={`rounded-lg border p-3 text-sm ${isError ? "border-red-200 bg-red-50 text-[#6D001A]" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>
            <p>{message}</p>
            {!isError && (
              <Link href="/login" className="mt-2 inline-block font-semibold underline underline-offset-4">
                Sign in with your new password →
              </Link>
            )}
          </div>
        )}
      </form>
    </main>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-white px-5 py-12">
      <Suspense fallback={<div className="text-sm text-neutral-600">Loading…</div>}>
        <ResetPasswordContent />
      </Suspense>
    </div>
  );
}
