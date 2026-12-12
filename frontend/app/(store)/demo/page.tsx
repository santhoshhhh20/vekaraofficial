import { CtaLink } from "@/components/ui/cta";

export const metadata = {
  title: "Preview only | Vekara",
  description: "VEKARA is available to browse as a noncommercial preview. Accounts and purchases are disabled.",
};

export default function DemoPage() {
  return (
    <main className="store-page">
      <section className="store-container empty-state max-w-2xl">
        <p className="eyebrow">Preview only</p>
        <h1 className="page-title">Checkout is unavailable</h1>
        <p className="mt-2 text-sm text-brand-navy/75">
          This is a noncommercial preview of VEKARA. You can explore the collection, but accounts, orders, and payments are disabled.
        </p>
        <div className="mt-6">
          <CtaLink variant="primary" size="md" href="/shop">Browse the collection</CtaLink>
        </div>
      </section>
    </main>
  );
}
