import Link from "next/link";

export default function AdminMfaSetupPage() {
  return (
    <main className="mx-auto max-w-lg space-y-5 bg-white p-8 text-neutral-950">
      <h1 className="text-2xl font-semibold">Administrator Access</h1>
      <p className="text-sm text-neutral-600">
        Vekara administrator sign-in uses email &amp; password or one-time email OTP delivered via SMTP to your
        administrator email. Sessions remain active for 12 hours.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/admin"
          className="inline-flex min-h-[44px] items-center rounded-full bg-neutral-950 px-5 text-sm font-semibold text-white"
        >
          Open Admin Dashboard
        </Link>
        <Link
          href="/admin/login"
          className="inline-flex min-h-[44px] items-center rounded-full border border-neutral-300 bg-white px-5 text-sm font-semibold text-neutral-900"
        >
          Admin Sign In
        </Link>
      </div>
    </main>
  );
}
