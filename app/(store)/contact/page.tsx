import type { Metadata } from "next";
import { ArrowUpRight, ChevronRight, Clock, Mail, MapPin, MessageCircle, Phone, ShieldCheck } from "lucide-react";
import { VEKARA_WHATSAPP_CHANNEL_URL } from "@/lib/brand/community-links";
import { getSiteSettingValues } from "@/modules/admin/services";
import { buildStorefrontSettings, STOREFRONT_SETTING_KEYS } from "@/lib/brand/storefront-settings";
import { telHref } from "@/lib/brand/store-details";
import { serializeJsonLd } from "@/lib/security/serialization";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Contact | Vekara",
  description: "Visit or contact Vekara Men's Multibrand Showroom in Udumalpet, Tamil Nadu.",
};

function jsonLd(value: Record<string, unknown>) {
  return serializeJsonLd(value);
}

export default async function ContactPage() {
  const rawSettings = await getSiteSettingValues([...STOREFRONT_SETTING_KEYS]);
  const { details, whatsappUrl, instagramUrl } = buildStorefrontSettings(rawSettings);
  const business = {
    "@context": "https://schema.org",
    "@type": "ClothingStore",
    name: details.name,
    address: {
      "@type": "PostalAddress",
      streetAddress: "RM Towers, Dhali Road",
      addressLocality: "Udumalpet",
      postalCode: "642126",
      addressRegion: "Tamil Nadu",
      addressCountry: "IN",
    },
    ...(details.phonePrimary ? { telephone: details.phonePrimary } : {}),
    ...(details.email ? { email: details.email } : {}),
    ...(instagramUrl ? { sameAs: [instagramUrl] } : {}),
    ...(details.mapUrl ? { hasMap: details.mapUrl } : {}),
  };

  return (
    <main className="store-page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(business) }} />
      <div className="mx-auto max-w-[1160px] px-4 sm:px-8">
        <div className="mb-10 max-w-2xl">
          <span className="vekara-bw-kicker">UDUMALPET FLAGSHIP · ESTD {details.estdYear}</span>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-black sm:text-5xl">
            Visit or reach our showroom team.
          </h1>
          <p className="mt-3 text-base leading-relaxed text-black/70">
            Speak directly with our floor specialists for garment sizing, tailoring fit, dispatch status, or in-store styling.
          </p>
        </div>

        <div className="grid gap-6 md:grid-cols-2">
          <article className="vekara-contact-bw-card">
            <div className="vekara-contact-bw-head">
              <span className="vekara-trust-bw-icon">
                <MapPin size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1D4ED8]">Showroom Address</p>
                <h2 className="mt-0.5 text-xl font-bold text-slate-950">Visit Vekara in Person</h2>
              </div>
            </div>
            {details.address && <p className="mt-4 text-sm leading-relaxed text-slate-600">{details.address}</p>}
            {details.hours && (
              <p className="mt-3 inline-flex w-fit items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800">
                <Clock size={13} aria-hidden="true" />
                <span>{details.hours}</span>
              </p>
            )}
            <ul className="vekara-card-checklist">
              <li>
                <ChevronRight size={14} aria-hidden="true" />
                <span>Try multi-brand shirts, trousers &amp; T-shirts side by side</span>
              </li>
              <li>
                <ChevronRight size={14} aria-hidden="true" />
                <span>On-floor sleeve &amp; hem fit guidance</span>
              </li>
            </ul>
            {details.mapUrl && (
              <div className="mt-6">
                <a
                  href={details.mapUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="vekara-contact-bw-btn-primary"
                >
                  <span>Open in Google Maps</span>
                  <ArrowUpRight size={15} aria-hidden="true" />
                </a>
              </div>
            )}
          </article>

          <article className="vekara-contact-bw-card">
            <div className="vekara-contact-bw-head">
              <span className="vekara-trust-bw-icon">
                <MessageCircle size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1D4ED8]">Direct Concierge</p>
                <h2 className="mt-0.5 text-xl font-bold text-slate-950">WhatsApp Stylist Desk</h2>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-slate-600">
              Send your chest/waist measurements or an order number for quick fit confirmation and tracking updates.
            </p>
            <ul className="vekara-card-checklist">
              <li>
                <ChevronRight size={14} aria-hidden="true" />
                <span>Instant chest, shoulder &amp; waist size match</span>
              </li>
              <li>
                <ChevronRight size={14} aria-hidden="true" />
                <span>Live courier dispatch &amp; parcel tracking</span>
              </li>
            </ul>
            <div className="mt-6 flex flex-wrap gap-3">
              <a
                href={whatsappUrl ?? VEKARA_WHATSAPP_CHANNEL_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="vekara-contact-bw-btn-primary"
              >
                <span>Chat on WhatsApp</span>
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
              <a href="/size-finder" className="vekara-contact-bw-btn-outline">
                <span>Try Size Analyser</span>
              </a>
            </div>
          </article>

          <article className="vekara-contact-bw-card">
            <div className="vekara-contact-bw-head">
              <span className="vekara-trust-bw-icon">
                <Phone size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1D4ED8]">Telephone</p>
                <h2 className="mt-0.5 text-xl font-bold text-slate-950">Call the Floor Team</h2>
              </div>
            </div>
            <div className="mt-4 flex flex-col gap-2.5">
              {details.phonePrimary && telHref(details.phonePrimary) && (
                <a href={telHref(details.phonePrimary)!} className="vekara-bw-contact-item">
                  <Phone size={16} aria-hidden="true" />
                  <div>
                    <small>Primary Desk</small>
                    <span>{details.phonePrimary}</span>
                  </div>
                </a>
              )}
              {details.phoneSecondary && telHref(details.phoneSecondary) && (
                <a href={telHref(details.phoneSecondary)!} className="vekara-bw-contact-item">
                  <Phone size={16} aria-hidden="true" />
                  <div>
                    <small>Alternate Line</small>
                    <span>{details.phoneSecondary}</span>
                  </div>
                </a>
              )}
            </div>
            <ul className="vekara-card-checklist">
              <li>
                <ChevronRight size={14} aria-hidden="true" />
                <span>Store stock check before visiting</span>
              </li>
            </ul>
          </article>

          <article className="vekara-contact-bw-card">
            <div className="vekara-contact-bw-head">
              <span className="vekara-trust-bw-icon">
                <Mail size={18} aria-hidden="true" />
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#1D4ED8]">Email &amp; Care</p>
                <h2 className="mt-0.5 text-xl font-bold text-slate-950">Support &amp; Orders</h2>
              </div>
            </div>
            <div className="mt-4 flex flex-col gap-3">
              {details.email && (
                <a href={`mailto:${details.email}`} className="vekara-bw-contact-item">
                  <Mail size={16} aria-hidden="true" />
                  <div>
                    <small>Showroom Email</small>
                    <span>{details.email}</span>
                  </div>
                </a>
              )}
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <ShieldCheck size={15} className="shrink-0 text-[#1D4ED8]" aria-hidden="true" />
                <span>GST invoices, verified Cashfree payments &amp; insured pan-India courier support.</span>
              </div>
            </div>
            <ul className="vekara-card-checklist">
              <li>
                <ChevronRight size={14} aria-hidden="true" />
                <span>Hassle-free size exchange within return window</span>
              </li>
            </ul>
          </article>
        </div>
      </div>
    </main>
  );
}
