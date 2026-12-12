"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, UserCheck } from "lucide-react";
import { NotificationPreferences } from "@/components/store/notification-preferences";

type ProfilePayload = {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  phone_verified: boolean;
  email_verified?: boolean;
};

async function send(url: string, method: string, payload: unknown) {
  const response = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = (await response.json()) as {
    ok: boolean;
    data?: Record<string, unknown>;
    error?: { message: string };
  };
  if (!response.ok || !result.ok) throw new Error(result.error?.message ?? "Request failed.");
  return result.data;
}

export default function AccountPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<ProfilePayload | null>(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/account/profile", { cache: "no-store" })
      .then((res) => res.json())
      .then((result: { ok: boolean; data?: ProfilePayload }) => {
        if (!active || !result.ok || !result.data) return;
        setProfile(result.data);
        setFullName(result.data.full_name || "");
        setEmail(result.data.email || "");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function run(callback: () => Promise<void>) {
    setBusy(true);
    setNotice("");
    try {
      await callback();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="store-page">
      <div className="store-container max-w-4xl">
        <p className="eyebrow">Your Vekara account</p>
        <h1 className="page-title">{profile?.full_name ? `Welcome, ${profile.full_name}` : "Account"}</h1>

        {profile && (
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#E5E7EB] bg-white p-5">
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-[#111827]">{profile.full_name || "Customer"}</p>
              <p className="text-[#4B5563]">{profile.email}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {profile.email_verified && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 font-medium text-[#111827]">
                  <UserCheck size={14} aria-hidden="true" />
                  <span className="inline-flex items-center gap-1 font-semibold text-[#166534]">
                    <CheckCircle2 size={13} aria-hidden="true" /> Email Verified
                  </span>
                </span>
              )}
            </div>
          </div>
        )}

        <nav aria-label="Account sections" className="mb-10 flex flex-wrap gap-3 border-b border-line pb-5 text-sm">
          {[
            ["Orders", "/account/orders"],
            ["Addresses", "/account/addresses"],
            ["Size profile", "/account/size-profile"],
            ["Wishlist", "/wishlist"],
          ].map(([label, href]) => (
            <Link className="border border-line px-4 py-3" href={href} key={href}>
              {label}
            </Link>
          ))}
        </nav>

        <div className="max-w-xl space-y-8">
          <section className="space-y-3">
            <h2 className="font-serif text-2xl">Profile name</h2>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  const updated = (await send("/api/account/profile", "PATCH", { full_name: fullName })) as ProfilePayload | undefined;
                  if (updated) {
                    setProfile(updated);
                    setFullName(updated.full_name);
                  }
                  setNotice("Profile name updated.");
                });
              }}
            >
              <label className="sr-only" htmlFor="account-full-name">
                Full name
              </label>
              <input
                id="account-full-name"
                className="store-input min-w-0 flex-1"
                type="text"
                autoComplete="name"
                minLength={2}
                maxLength={80}
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              <button className="button-dark !mt-0" disabled={busy}>
                Save
              </button>
            </form>
          </section>

          <h2 className="font-serif text-3xl">Account security</h2>
          <NotificationPreferences />

          <section className="space-y-3">
            <h2 className="font-serif text-2xl">Change email</h2>
            <p className="text-sm text-muted">We’ll send verification instructions to confirm the change.</p>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                void run(async () => {
                  await send("/api/account/email", "PATCH", { email });
                  setNotice("Check your email inbox to verify this email change.");
                });
              }}
            >
              <label className="sr-only" htmlFor="account-email">
                New email address
              </label>
              <input
                id="account-email"
                className="store-input min-w-0 flex-1"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <button className="button-dark !mt-0" disabled={busy}>
                Update
              </button>
            </form>
          </section>

          <section className="space-y-4 border-t border-line pt-7">
            <h2 className="font-serif text-2xl">Your data</h2>
            <p className="text-sm leading-6 text-muted">You can download a copy of your account data or request account deletion.</p>
            <div className="flex flex-wrap gap-3">
              <button
                className="border border-line px-4 py-3 text-sm"
                onClick={() =>
                  void run(async () => {
                    const response = await fetch("/api/account/export");
                    const result = (await response.json()) as {
                      ok: boolean;
                      data?: unknown;
                      error?: { message: string };
                    };
                    if (!response.ok || !result.ok) throw new Error(result.error?.message ?? "Export failed.");
                    const blob = new Blob([JSON.stringify(result.data, null, 2)], { type: "application/json" });
                    const url = URL.createObjectURL(blob);
                    const anchor = document.createElement("a");
                    anchor.href = url;
                    anchor.download = "vekara-account-data.json";
                    anchor.click();
                    URL.revokeObjectURL(url);
                    setNotice("Your data export is ready.");
                  })
                }
              >
                Download my data
              </button>
              <button
                className="border border-red-800 px-4 py-3 text-sm text-red-800"
                disabled={busy}
                onClick={() => {
                  if (window.confirm("Delete your account and associated personal data? This cannot be undone.")) {
                    void run(async () => {
                      await send("/api/account/deletion", "POST", { confirm: true });
                      router.push("/");
                    });
                  }
                }}
              >
                Delete account
              </button>
            </div>
          </section>

          {notice && <p role="status">{notice}</p>}
        </div>
      </div>
    </main>
  );
}
