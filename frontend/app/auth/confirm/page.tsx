"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { BrandLockup } from "@/components/brand/brand-lockup";
import { mergeWishlistOnLogin } from "@/lib/wishlist/client-store";

type ConfirmResult = {
  verified: boolean;
  purpose: string;
  email: string;
  authenticated: boolean;
  is_admin?: boolean;
  redirect_to?: string;
};

function ConfirmEmailContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";

  const [status, setStatus] = useState<"verifying" | "verified" | "error">(token ? "verifying" : "error");
  const [message, setMessage] = useState(
    token ? "Confirming your email address…" : "Confirmation link is missing a valid token.",
  );
  const [confirmedEmail, setConfirmedEmail] = useState("");
  const [redirectTo, setRedirectTo] = useState("/account");

  useEffect(() => {
    if (!token) return;
    let active = true;
    void fetch("/api/auth/confirm", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (response) => {
        const result = (await response.json()) as {
          ok: boolean;
          data?: ConfirmResult;
          error?: { message?: string };
        };
        if (!response.ok || !result.ok || !result.data) {
          throw new Error(result.error?.message ?? "This confirmation link is invalid or expired.");
        }
        if (result.data.authenticated && !result.data.is_admin) {
          await Promise.all([
            fetch("/api/cart/merge", { method: "POST" }).catch(() => {}),
            mergeWishlistOnLogin().catch(() => {}),
          ]);
          window.dispatchEvent(new Event("vekara-cart-updated"));
        }
        if (!active) return;
        setConfirmedEmail(result.data.email);
        setRedirectTo(result.data.redirect_to || "/account");
        setStatus("verified");
        setMessage(
          result.data.purpose === "password_reset"
            ? "Reset link verified. Continue below to set your new password."
            : "Your email has been verified and your session is active.",
        );
      })
      .catch((error: unknown) => {
        if (!active) return;
        setStatus("error");
        setMessage(error instanceof Error ? error.message : "Could not verify this confirmation link.");
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-8 text-center shadow-sm">
      <div className="mb-6 flex justify-center">
        <BrandLockup variant="color" className="auth-nav-lockup" />
      </div>

      {status === "verifying" && (
        <div className="space-y-3 py-4">
          <Loader2 size={32} className="mx-auto animate-spin text-neutral-900" aria-hidden="true" />
          <h1 className="text-xl font-bold text-neutral-950">Confirming your account…</h1>
          <p className="text-sm text-neutral-600">{message}</p>
        </div>
      )}

      {status === "verified" && (
        <div className="space-y-4">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200">
            <CheckCircle2 size={26} aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950">Email confirmed</h1>
          <p className="text-sm leading-6 text-neutral-600">
            {confirmedEmail ? (
              <>
                <strong className="text-neutral-950">{confirmedEmail}</strong> is verified. You are signed in and ready to shop at Vekara.
              </>
            ) : (
              message
            )}
          </p>
          <div className="flex flex-col gap-2.5 pt-2">
            <Link
              href={redirectTo}
              className="inline-flex min-h-[46px] items-center justify-center rounded-full bg-neutral-950 px-6 text-sm font-semibold text-white transition hover:bg-[#6D001A]"
            >
              Continue to Vekara
            </Link>
            <Link
              href="/shop/all"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-neutral-300 bg-white px-5 text-sm font-semibold text-neutral-900 transition hover:border-neutral-950"
            >
              Browse Showroom
            </Link>
          </div>
        </div>
      )}

      {status === "error" && (
        <div className="space-y-4">
          <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#6D001A] ring-1 ring-red-200">
            <AlertTriangle size={24} aria-hidden="true" />
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-neutral-950">Confirmation link invalid</h1>
          <p className="text-sm leading-6 text-neutral-600">{message}</p>
          <Link
            href="/login"
            className="inline-flex min-h-[46px] w-full items-center justify-center rounded-full bg-neutral-950 px-6 text-sm font-semibold text-white transition hover:bg-[#6D001A]"
          >
            Back to Sign In
          </Link>
        </div>
      )}
    </div>
  );
}

export default function AuthConfirmPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-white px-5 py-12 text-neutral-950">
      <Suspense fallback={<div className="text-sm text-neutral-600">Confirming…</div>}>
        <ConfirmEmailContent />
      </Suspense>
    </main>
  );
}
