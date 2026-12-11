"use client";

import { useState } from "react";
import { AlertCircle, Check, Store, Truck } from "lucide-react";
import { saveAdminRecord } from "@/app/(admin)/actions";
import { BRAND_VALUES } from "@/lib/brand/navigation";
import { STOREFRONT_SETTING_KEYS } from "@/lib/brand/storefront-settings";

type Setting = { key: string; value: unknown };
type NoticeBanner = { tone: "success" | "error"; text: string } | null;

const textKeys = [
  "brand_name",
  "brand_tagline",
  "store_estd_year",
  "store_address",
  "store_map_url",
  "store_hours",
  "store_phone_primary",
  "store_phone_secondary",
  "store_email",
  "whatsapp_number",
  "whatsapp_default_message",
  "instagram_url",
  "hero_fallback_headline",
  "delivery_window_text",
  "grievance_officer_name",
  "grievance_officer_contact",
  "grievance_ack_sla",
  "grievance_resolution_sla",
  "ga_measurement_id",
  "clarity_project_id",
] as const;

function valueText(value: unknown) {
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  return "";
}

function readIntField(value: unknown, fallback: string, nestedKeys: string[] = []): string {
  if (typeof value === "number" && Number.isInteger(value)) return String(value);
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const key of nestedKeys) {
      const candidate = (value as Record<string, unknown>)[key];
      if (typeof candidate === "number" && Number.isInteger(candidate)) return String(candidate);
    }
  }
  return fallback;
}

export function BrandSettingsPanel({ initialSettings }: { initialSettings: Setting[] }) {
  const saved = new Map(initialSettings.map((setting) => [setting.key, setting.value]));
  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(textKeys.map((key) => [key, valueText(saved.get(key))])),
  );
  const [returnsDays, setReturnsDays] = useState(() => readIntField(saved.get("returns_window_days"), "", ["days"]));
  const [lowStockThreshold, setLowStockThreshold] = useState(() => readIntField(saved.get("low_stock_threshold"), "3", ["threshold"]));
  const [freeDeliveryRupees, setFreeDeliveryRupees] = useState(() => {
    const paise = Number(readIntField(saved.get("free_shipping_threshold_paise"), "0", ["amount_paise"]));
    return paise > 0 ? String(Math.round(paise / 100)) : "0";
  });
  const [brandValues, setBrandValues] = useState(() =>
    Array.isArray(saved.get("brand_values"))
      ? (saved.get("brand_values") as unknown[]).filter((value): value is string => typeof value === "string").join("\n")
      : BRAND_VALUES.join("\n"),
  );
  const [featured, setFeatured] = useState(() =>
    Array.isArray(saved.get("featured_category_slugs"))
      ? (saved.get("featured_category_slugs") as unknown[]).filter((value): value is string => typeof value === "string").join(", ")
      : "",
  );
  const [categoryImages, setCategoryImages] = useState(() => {
    const value = saved.get("category_images");
    return value && typeof value === "object" && !Array.isArray(value)
      ? Object.entries(value)
          .map(([slug, url]) => `${slug} = ${String(url)}`)
          .join("\n")
      : "";
  });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<NoticeBanner>(null);

  async function save() {
    setBusy(true);
    setNotice(null);
    try {
      const imageMap = Object.fromEntries(
        categoryImages
          .split(/\r?\n/)
          .flatMap((line) => {
            const separator = line.indexOf("=");
            if (separator < 1) return [];
            return [[line.slice(0, separator).trim(), line.slice(separator + 1).trim()]];
          })
          .filter(([slug, url]) => slug && url),
      );
      const parsedReturns = /^\d+$/.test(returnsDays.trim()) ? Number(returnsDays.trim()) : null;
      const parsedThreshold = /^\d+$/.test(lowStockThreshold.trim()) ? Number(lowStockThreshold.trim()) : 3;
      const parsedFreeDeliveryRupees = /^\d+$/.test(freeDeliveryRupees.trim()) ? Number(freeDeliveryRupees.trim()) : 0;

      const data: Record<string, unknown> = {
        ...values,
        returns_window_days: parsedReturns,
        low_stock_threshold: parsedThreshold,
        free_shipping_threshold_paise: { amount_paise: parsedFreeDeliveryRupees * 100 },
        brand_values: brandValues
          .split(/\r?\n/)
          .map((value) => value.trim())
          .filter(Boolean),
        featured_category_slugs: featured
          .split(/[\n,]/)
          .map((value) => value.trim())
          .filter(Boolean),
        category_images: imageMap,
      };
      for (const key of STOREFRONT_SETTING_KEYS) {
        if (data[key] === undefined) continue;
        await saveAdminRecord({ entity: "site_settings", id: undefined, value: { key, value: data[key] } });
      }
      setNotice({ tone: "success", text: "All showroom details and store rules saved." });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not save these settings." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="admin-panel-stack" aria-label="Store info and rules">
      <div className="admin-section-bar">
        <div>
          <p className="admin-eyebrow">Store Setup</p>
          <h2>Showroom Info, Delivery &amp; Policies</h2>
          <p className="admin-subcopy">
            Keep your shop address, phone numbers, WhatsApp button, delivery timelines, and return rules up to date.
          </p>
        </div>
        <button className="admin-primary-btn" type="button" disabled={busy} onClick={() => void save()}>
          <Check size={16} aria-hidden="true" />
          <span>{busy ? "Saving..." : "Save All Settings"}</span>
        </button>
      </div>

      {notice && (
        <div
          role={notice.tone === "error" ? "alert" : "status"}
          className={`admin-toast-banner ${notice.tone === "error" ? "is-error" : "is-success"}`}
        >
          {notice.tone === "error" ? <AlertCircle size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="admin-brand-panel space-y-4">
        <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-3">
          <Store size={17} aria-hidden="true" />
          <h3 className="text-base font-bold text-[#111827]">1. Showroom Details &amp; Customer Contact</h3>
        </div>
        <div className="admin-settings-grid">
          <label>
            Store Name
            <input value={values.brand_name} onChange={(event) => setValues({ ...values, brand_name: event.target.value })} />
          </label>
          <label>
            Store Tagline
            <input value={values.brand_tagline} onChange={(event) => setValues({ ...values, brand_tagline: event.target.value })} />
          </label>
          <label>
            Year Opened (ESTD)
            <input value={values.store_estd_year} placeholder="2021" onChange={(event) => setValues({ ...values, store_estd_year: event.target.value })} />
          </label>
          <label>
            Open Hours
            <input placeholder="e.g. Everyday: 9:30 AM - 9:30 PM" value={values.store_hours} onChange={(event) => setValues({ ...values, store_hours: event.target.value })} />
          </label>
          <label className="span-two">
            Showroom Address
            <input value={values.store_address} onChange={(event) => setValues({ ...values, store_address: event.target.value })} />
          </label>
          <label>
            Primary Phone Number
            <input type="tel" value={values.store_phone_primary} onChange={(event) => setValues({ ...values, store_phone_primary: event.target.value })} />
          </label>
          <label>
            Alternate Phone Number
            <input type="tel" value={values.store_phone_secondary} onChange={(event) => setValues({ ...values, store_phone_secondary: event.target.value })} />
          </label>
          <label>
            Support Email Address
            <input type="email" value={values.store_email} onChange={(event) => setValues({ ...values, store_email: event.target.value })} />
          </label>
          <label>
            WhatsApp Number (with 91)
            <input inputMode="numeric" value={values.whatsapp_number} onChange={(event) => setValues({ ...values, whatsapp_number: event.target.value.replace(/\D/g, "") })} />
          </label>
          <label>
            Google Maps Link
            <input inputMode="url" value={values.store_map_url} onChange={(event) => setValues({ ...values, store_map_url: event.target.value })} />
          </label>
          <label>
            Instagram Profile Link
            <input inputMode="url" placeholder="Leave blank to hide Instagram icon" value={values.instagram_url} onChange={(event) => setValues({ ...values, instagram_url: event.target.value })} />
          </label>
          <label className="span-two">
            Default WhatsApp Greeting Message
            <input value={values.whatsapp_default_message} onChange={(event) => setValues({ ...values, whatsapp_default_message: event.target.value })} />
          </label>
        </div>
      </div>

      <div className="admin-brand-panel space-y-4">
        <div className="flex items-center gap-2 border-b border-[#E5E7EB] pb-3">
          <Truck size={17} aria-hidden="true" />
          <h3 className="text-base font-bold text-[#111827]">2. Delivery, Returns &amp; Stock Alerts</h3>
        </div>
        <div className="admin-settings-grid">
          <label className="span-two">
            Delivery Time Promise
            <input
              value={values.delivery_window_text}
              placeholder="2-5 business days in Tamil Nadu · 4-7 days across India"
              onChange={(event) => setValues({ ...values, delivery_window_text: event.target.value })}
            />
          </label>
          <label>
            Return / Exchange Window (Days)
            <input inputMode="numeric" value={returnsDays} placeholder="7" onChange={(event) => setReturnsDays(event.target.value.replace(/\D/g, ""))} />
          </label>
          <label>
            Free Delivery Minimum Order (₹)
            <input inputMode="numeric" value={freeDeliveryRupees} onChange={(event) => setFreeDeliveryRupees(event.target.value.replace(/\D/g, ""))} />
          </label>
          <label>
            Low Stock Alert Count (0 turns off)
            <input inputMode="numeric" value={lowStockThreshold} onChange={(event) => setLowStockThreshold(event.target.value.replace(/\D/g, ""))} />
          </label>
          <label>
            Homepage Default Title (if no banner active)
            <input value={values.hero_fallback_headline} onChange={(event) => setValues({ ...values, hero_fallback_headline: event.target.value })} />
          </label>
          <label className="span-two">
            Store Trust Promises (one line per bullet)
            <textarea rows={3} value={brandValues} onChange={(event) => setBrandValues(event.target.value)} />
          </label>
        </div>
      </div>

      <details className="admin-brand-panel admin-advanced-panel">
        <summary className="cursor-pointer list-none font-bold text-[#111827]">
          3. Optional Compliance, Analytics &amp; Technical Links (Click to Expand)
        </summary>
        <div className="admin-settings-grid pt-4">
          <label>
            Customer Grievance Officer Name
            <input value={values.grievance_officer_name} onChange={(event) => setValues({ ...values, grievance_officer_name: event.target.value })} />
          </label>
          <label>
            Grievance Contact (Email or Phone)
            <input value={values.grievance_officer_contact} onChange={(event) => setValues({ ...values, grievance_officer_contact: event.target.value })} />
          </label>
          <label>
            Grievance Reply Timeframe
            <input value={values.grievance_ack_sla} placeholder="Acknowledgement within 48 hours" onChange={(event) => setValues({ ...values, grievance_ack_sla: event.target.value })} />
          </label>
          <label>
            Grievance Resolution Timeframe
            <input value={values.grievance_resolution_sla} placeholder="Resolution within 30 days" onChange={(event) => setValues({ ...values, grievance_resolution_sla: event.target.value })} />
          </label>
          <label>
            Google Analytics 4 ID
            <input value={values.ga_measurement_id} placeholder="G-XXXXXXXXXX" onChange={(event) => setValues({ ...values, ga_measurement_id: event.target.value.trim() })} />
          </label>
          <label>
            Microsoft Clarity Project ID
            <input value={values.clarity_project_id} placeholder="Optional Clarity ID" onChange={(event) => setValues({ ...values, clarity_project_id: event.target.value.trim() })} />
          </label>
          <label>
            Featured Category Slugs (comma separated)
            <textarea rows={3} value={featured} onChange={(event) => setFeatured(event.target.value)} />
          </label>
          <label>
            Category Photo Links (Tip: edit visually in Categories tab)
            <textarea rows={3} value={categoryImages} onChange={(event) => setCategoryImages(event.target.value)} />
          </label>
        </div>
        <p className="admin-settings-note">
          Analytics tools only activate after a shopper accepts cookies. Confirm grievance details for Indian E-Commerce compliance.
        </p>
      </details>

      <div className="flex justify-end">
        <button className="admin-primary-btn" type="button" disabled={busy} onClick={() => void save()}>
          <Check size={16} aria-hidden="true" />
          <span>{busy ? "Saving..." : "Save All Settings"}</span>
        </button>
      </div>
    </section>
  );
}
