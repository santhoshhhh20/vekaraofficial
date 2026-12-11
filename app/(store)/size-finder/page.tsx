"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, Filter, Ruler, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { ArrowFillButton } from "@/components/ui/arrow-fill-button";
import { cmToInches, validateBodyMeasurements, type BodyMeasurements, type FitPreference, type MeasurementKey } from "@/lib/sizing";
import { formatINR, toPaise } from "@/lib/money";
import { openProductQuickView } from "@/components/store/product-quick-view-modal";
import { track } from "@/lib/analytics/track";

type Category = { id: string; name: string; slug: string; parent_id: string | null };
type Profile = BodyMeasurements & { fit_preference: FitPreference };
type Result = {
  brands: {
    brand_id: string;
    brand_name: string;
    chart_name: string;
    measurement_type: string;
    sizeLabel: string;
    confidence: number;
    confidenceBand: string;
    betweenSizes: boolean;
    alternateSize?: string;
  }[];
  comparison: {
    brand_id: string;
    brand_name: string;
    chart_name: string;
    measurement_type: "body" | "garment";
    rows: {
      size_label: string;
      chest_cm: number | null;
      waist_cm: number | null;
      length_cm: number | null;
      shoulder_cm: number | null;
      inseam_cm: number | null;
    }[];
  }[];
  products: {
    id: string;
    variant_id: string;
    brand_id: string;
    name: string;
    slug: string;
    price_paise: number;
    size: string;
    variant_color: string | null;
    available_qty: number;
    fit_error: number;
  }[];
};
type ApiResponse<T> = { ok: true; data: T } | { ok: false; error: { message: string } };

const fields: { key: MeasurementKey; label: string; required: boolean; hint: string }[] = [
  { key: "chest_cm", label: "Chest", required: true, hint: "Fullest part across chest" },
  { key: "waist_cm", label: "Waist", required: true, hint: "Natural trouser line" },
  { key: "length_cm", label: "Length", required: false, hint: "Collar seam to hem" },
  { key: "shoulder_cm", label: "Shoulder", required: false, hint: "Shoulder seam to seam" },
  { key: "inseam_cm", label: "Inseam", required: false, hint: "Crotch seam to ankle" },
];
const emptyMeasurements: Record<MeasurementKey, string> = {
  chest_cm: "",
  waist_cm: "",
  length_cm: "",
  shoulder_cm: "",
  inseam_cm: "",
};

async function readJson<T>(response: Response): Promise<T> {
  const result = (await response.json()) as ApiResponse<T>;
  if (!response.ok || !result.ok) throw new Error(result.ok ? "Request failed." : result.error.message);
  return result.data;
}

function displayCm(value: number | null, inches: boolean) {
  if (value === null) return "—";
  const inchValue = `${cmToInches(value).toFixed(1)} in`;
  return inches ? `${inchValue} (${value} cm)` : `${value} cm (${inchValue})`;
}

function displayError(value: string | undefined, inches: boolean) {
  if (!value || !inches) return value;
  return value
    .replace(/between (\d+) and (\d+) cm/, (_match, min: string, max: string) => `between ${cmToInches(Number(min)).toFixed(1)} and ${cmToInches(Number(max)).toFixed(1)} inches`)
    .replace(/at least (\d+) cm/, (_match, min: string) => `at least ${cmToInches(Number(min)).toFixed(1)} inches`)
    .replace(/at most (\d+) cm/, (_match, max: string) => `at most ${cmToInches(Number(max)).toFixed(1)} inches`);
}

function MeasureGuide() {
  const guides = [
    { label: "Chest", caption: "Wrap around fullest chest", direction: "around", path: "M14 38 Q50 18 86 38" },
    { label: "Waist", caption: "Measure above hip bone", direction: "around", path: "M20 52 Q50 40 80 52" },
    { label: "Length", caption: "Neck base down to hem", direction: "vertical", path: "M76 20 L76 82" },
    { label: "Shoulder", caption: "Outer edge across back", direction: "across", path: "M22 28 L78 28" },
    { label: "Inseam", caption: "Inner thigh to ankle", direction: "vertical", path: "M50 54 L50 86" },
  ];
  return (
    <div className="sf-measure-grid">
      {guides.map((guide) => (
        <figure key={guide.label} className="sf-measure-card">
          <svg viewBox="0 0 100 100" role="img" aria-label={`${guide.label} measurement guide`} className="mx-auto h-20 w-20 text-[#282B4A]">
            <circle cx="50" cy="12" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M38 23 L25 30 L18 53 L30 57 L35 45 L35 85 L48 85 L50 58 L52 85 L65 85 L65 45 L70 57 L82 53 L75 30 L62 23 Z" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d={guide.path} fill="none" stroke="#6D001A" strokeWidth="3" strokeDasharray="4 3" />
            {guide.direction === "vertical" && <path d="M72 24 L76 20 L80 24 M72 78 L76 82 L80 78" fill="none" stroke="#6D001A" strokeWidth="2" />}
          </svg>
          <figcaption className="mt-2 font-semibold text-[#282B4A]">{guide.label}</figcaption>
          <span className="mt-0.5 block text-xs text-[#282B4A]/70">{guide.caption}</span>
        </figure>
      ))}
    </div>
  );
}

export default function SizeFinderPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryId, setCategoryId] = useState("");
  const [values, setValues] = useState(emptyMeasurements);
  const [fitPreference, setFitPreference] = useState<FitPreference>("regular");
  const [inches, setInches] = useState(false);
  const [brandFilter, setBrandFilter] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [colorFilter, setColorFilter] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<MeasurementKey, string>>>({});

  useEffect(() => {
    void fetch("/api/sizing/catalog")
      .then((response) => readJson<{ categories: Category[]; profile: Profile | null }>(response))
      .then(({ categories: allCategories, profile }) => {
        const selected = allCategories.filter((category) => category.parent_id !== null && category.slug !== "menswear");
        setCategories(selected);
        setCategoryId(selected[0]?.id ?? "");
        if (profile) {
          setValues(
            Object.fromEntries(fields.map(({ key }) => [key, profile[key] == null ? "" : String(profile[key])])) as Record<MeasurementKey, string>,
          );
          setFitPreference(profile.fit_preference);
        }
      })
      .catch((error: unknown) => setNotice(error instanceof Error ? error.message : "Could not load size finder."));
  }, []);

  const measurements = useMemo(
    () => Object.fromEntries(fields.map(({ key }) => [key, values[key] === "" ? null : Number(values[key])])) as BodyMeasurements,
    [values],
  );
  const localErrors = validateBodyMeasurements(measurements);

  async function submit(applyFilters = false) {
    setErrors(localErrors);
    if (Object.keys(localErrors).length) {
      setNotice("Check the measurement fields highlighted below.");
      return;
    }
    if (!categoryId) {
      setNotice("Choose a category with a size chart.");
      return;
    }
    setBusy(true);
    setNotice("");
    try {
      const filters = applyFilters
        ? {
            ...(brandFilter ? { brand_id: brandFilter } : {}),
            ...(minPrice ? { min_price_paise: toPaise(minPrice) } : {}),
            ...(maxPrice ? { max_price_paise: toPaise(maxPrice) } : {}),
            ...(colorFilter.trim() ? { color: colorFilter.trim() } : {}),
          }
        : {};
      const response = await fetch("/api/sizing/recommendation", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ category_id: categoryId, measurements, fit_preference: fitPreference, filters }),
      });
      const data = await readJson<Result>(response);
      setResult(data);
      setErrors({});
      track("size_analyser_complete", {
        count: data.brands.length,
        fit_preference: fitPreference,
        recommended_size: data.brands[0]?.sizeLabel ?? "",
      });
      setNotice(data.brands.length ? "Recommendations updated across matched showroom brands." : "No size charts are available for this category yet.");
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not calculate your size.");
    } finally {
      setBusy(false);
    }
  }

  const brandNames = new Map(result?.brands.map((brand) => [brand.brand_id, brand.brand_name]) ?? []);

  return (
    <main className="sf-page">
      <section className="sf-hero-band">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-end justify-between gap-6 px-5 py-12 sm:px-10 lg:px-12">
          <div className="max-w-2xl space-y-3">
            <p className="sf-hero-eyebrow">
              <Ruler size={14} aria-hidden="true" />
              <span>VEKARA PRECISION FIT STUDIO</span>
            </p>
            <h1>Size Analyser</h1>
            <p>
              Enter your measurements once to match exact sizes across all partner menswear labels, view confidence scores, and shop in-stock garments tailored to your cut.
            </p>
          </div>
          <div className="sf-unit-switch">
            <label className="sf-unit-toggle">
              <input type="checkbox" checked={inches} onChange={(event) => setInches(event.target.checked)} />
              <span>Show measurements in inches</span>
            </label>
            <Link href="/account/size-profile" className="sf-profile-link">
              <span>Save profile in Account</span>
              <ArrowUpRight size={14} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[1440px] space-y-10 px-5 py-10 sm:px-10 lg:px-12">
        <div className="grid gap-8 lg:grid-cols-[1.25fr_0.95fr]">
          <section className="sf-workbench-card" aria-label="Body measurements form">
            <div className="sf-card-head">
              <div>
                <p className="eyebrow">Step 01 · Input Measurements</p>
                <h2>Enter body dimensions</h2>
              </div>
              <SlidersHorizontal size={18} className="text-[#282B4A]/60" aria-hidden="true" />
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="sf-field sm:col-span-2">
                <span>Garment Category</span>
                <select
                  className="store-input"
                  value={categoryId}
                  onChange={(event) => {
                    setCategoryId(event.target.value);
                    setResult(null);
                  }}
                >
                  <option value="">Choose a category</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>

              {fields.map(({ key, label, required, hint }) => {
                const cmValue = values[key] === "" ? "" : Number(values[key]);
                const shown = cmValue === "" ? "" : inches ? cmToInches(cmValue).toFixed(1) : String(cmValue);
                const fieldError = displayError(errors[key] ?? localErrors[key], inches);
                return (
                  <label key={key} className="sf-field">
                    <span>
                      {label} ({inches ? "in" : "cm"}){required ? " *" : ""}
                    </span>
                    <input
                      className="store-input"
                      type="number"
                      step="0.1"
                      inputMode="decimal"
                      placeholder={inches ? "e.g. 40.0" : "e.g. 102"}
                      value={shown}
                      aria-invalid={Boolean(fieldError)}
                      onChange={(event) => {
                        const nextShown = event.target.value;
                        const nextCm = nextShown === "" ? "" : String(inches ? Number(nextShown) * 2.54 : Number(nextShown));
                        setValues((current) => ({ ...current, [key]: nextCm }));
                        setErrors((current) => ({ ...current, [key]: undefined }));
                      }}
                    />
                    <small className="text-xs text-[#282B4A]/65">{hint}</small>
                    {fieldError && <span className="block text-xs font-semibold text-[#6D001A]">{fieldError}</span>}
                  </label>
                );
              })}

              <div className="sf-field sm:col-span-2">
                <span>Preferred Silhouette</span>
                <div className="sf-fit-pills" role="group" aria-label="Fit preference">
                  {(["slim", "regular", "relaxed"] as const).map((option) => (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={fitPreference === option}
                      className={`sf-fit-pill ${fitPreference === option ? "is-active" : ""}`}
                      onClick={() => setFitPreference(option)}
                    >
                      {option.charAt(0).toUpperCase() + option.slice(1)} Fit
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-[#282B4A]/10 pt-5">
              <p className="text-xs text-[#282B4A]/70">Matching logic compares body &amp; garment specs across all verified charts.</p>
              <ArrowFillButton
                as="button"
                type="button"
                btnText={busy ? "Calculating fits…" : "Find my sizes"}
                disabled={busy}
                size="md"
                variant="primary"
                onClick={() => void submit(false)}
              />
            </div>
          </section>

          <section className="sf-guide-card" aria-label="How to measure">
            <div className="sf-card-head">
              <div>
                <p className="eyebrow">Step 02 · Measuring Tape Guide</p>
                <h2>How to measure accurately</h2>
              </div>
            </div>
            <p className="mt-2 text-sm text-[#282B4A]/75">
              Hold a soft measuring tape level against the body without pulling tight. Toggle units at the top anytime between centimetres and inches.
            </p>
            <div className="mt-5">
              <MeasureGuide />
            </div>
            <div className="mt-6 flex items-start gap-3 rounded-xl border border-[#E5E7EB] bg-white p-4 text-xs text-[#282B4A]/85">
              <ShieldCheck size={18} className="mt-0.5 shrink-0 text-[#6D001A]" aria-hidden="true" />
              <p>
                <strong>Showroom calibration note:</strong> Size recommendations reflect verified label charts. Between sizes automatically adjust based on your Slim, Regular, or Relaxed preference.
              </p>
            </div>
          </section>
        </div>

        {notice && (
          <div role="status" className="sf-status-toast">
            <CheckCircle2 size={17} aria-hidden="true" />
            <span>{notice}</span>
          </div>
        )}

        {result && (
          <div className="space-y-10">
            <section className="space-y-4">
              <div>
                <p className="eyebrow">Matched Labels</p>
                <h2 className="text-2xl font-bold text-[#282B4A]">Brand recommendations</h2>
              </div>
              {result.brands.length ? (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {result.brands.map((brand) => (
                    <article key={brand.brand_id} className="sf-result-card">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-xs font-semibold uppercase tracking-wider text-[#282B4A]/65">{brand.chart_name}</span>
                          <h3 className="mt-0.5 text-lg font-bold text-[#282B4A]">{brand.brand_name}</h3>
                        </div>
                        <span className="sf-confidence-pill">
                          {brand.confidenceBand} · {brand.confidence}%
                        </span>
                      </div>
                      <div className="mt-4 flex items-baseline gap-3">
                        <span className="text-xs uppercase tracking-widest text-[#282B4A]/60">Recommended</span>
                        <strong className="text-3xl font-bold text-[#6D001A]">{brand.sizeLabel}</strong>
                      </div>
                      {brand.betweenSizes && (
                        <p className="mt-3 rounded-lg border border-[#E5E7EB] bg-white p-2.5 text-xs text-[#282B4A]/85">
                          Between sizes <strong>{brand.alternateSize}</strong> and <strong>{brand.sizeLabel}</strong>;{" "}
                          {fitPreference === "slim" ? "closer cut recommended" : "relaxed allowance applied"} for {fitPreference} fit.
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-[#282B4A]/15 bg-white p-6 text-sm text-[#282B4A]/80">No matching size charts are available for this category.</p>
              )}
            </section>

            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="eyebrow">Ready to Dispatch</p>
                  <h2 className="text-2xl font-bold text-[#282B4A]">Suggested products in your size</h2>
                </div>
              </div>

              <div className="sf-filter-bar">
                <label className="sf-field">
                  <span>Brand</span>
                  <select className="store-input" value={brandFilter} onChange={(event) => setBrandFilter(event.target.value)}>
                    <option value="">All brands</option>
                    {result.brands.map((brand) => (
                      <option key={brand.brand_id} value={brand.brand_id}>
                        {brand.brand_name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="sf-field">
                  <span>Min price (₹)</span>
                  <input className="store-input" inputMode="decimal" placeholder="0" value={minPrice} onChange={(event) => setMinPrice(event.target.value)} />
                </label>
                <label className="sf-field">
                  <span>Max price (₹)</span>
                  <input className="store-input" inputMode="decimal" placeholder="10000" value={maxPrice} onChange={(event) => setMaxPrice(event.target.value)} />
                </label>
                <label className="sf-field">
                  <span>Color</span>
                  <input className="store-input" placeholder="e.g. Navy" value={colorFilter} onChange={(event) => setColorFilter(event.target.value)} />
                </label>
                <button className="cta-pill cta-pill-outline-dark self-end" type="button" disabled={busy} onClick={() => void submit(true)}>
                  <Filter size={15} aria-hidden="true" />
                  <span>Apply filters</span>
                </button>
              </div>

              {result.products.length ? (
                <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {result.products.map((product) => (
                    <li key={product.variant_id} className="sf-matched-product">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold uppercase tracking-widest text-[#282B4A]/65">
                            {brandNames.get(product.brand_id) ?? "Vekara"}
                          </span>
                          <p className="mt-1 font-bold text-[#282B4A]">{product.name}</p>
                        </div>
                        <span className="rounded-md bg-[#282B4A] px-2.5 py-1 text-xs font-bold text-white">Size {product.size}</span>
                      </div>
                      <p className="mt-2 text-xs text-[#282B4A]/75">
                        {product.variant_color ? `Color: ${product.variant_color} · ` : ""}In stock: {product.available_qty} units
                      </p>
                      <div className="mt-4 flex items-center justify-between border-t border-[#282B4A]/10 pt-3">
                        <span className="text-lg font-bold text-[#6D001A]">{formatINR(product.price_paise)}</span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            className="sf-quickview-btn"
                            onClick={() => openProductQuickView(product.slug)}
                          >
                            Quick view
                          </button>
                          <Link href={`/products/${product.slug}`} className="sf-link-btn" aria-label={`Open ${product.name}`}>
                            <ArrowUpRight size={15} />
                          </Link>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-xl border border-[#282B4A]/15 bg-white p-6 text-sm text-[#282B4A]/80">
                  No active in-stock products matched those filters.
                </p>
              )}
            </section>

            <section className="sf-comparison-card">
              <div>
                <p className="eyebrow">Side-by-Side Specs</p>
                <h2 className="mt-1 text-xl font-bold text-[#282B4A]">Compare brand size charts</h2>
              </div>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[760px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="bg-white text-[#111827]">
                      {["Brand", "Type", "Size", "Chest", "Waist", "Length", "Shoulder", "Inseam"].map((heading) => (
                        <th className="border border-[#282B4A]/15 p-3 font-semibold" key={heading}>
                          {heading}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.comparison.flatMap((chart) =>
                      chart.rows.map((row) => (
                        <tr key={`${chart.brand_id}-${row.size_label}`} className="bg-white hover:bg-[#F9FAFB]/60">
                          <td className="border border-[#282B4A]/12 p-3 font-medium">{chart.brand_name}</td>
                          <td className="border border-[#282B4A]/12 p-3 capitalize text-[#282B4A]/75">{chart.measurement_type}</td>
                          <td className="border border-[#282B4A]/12 p-3 font-bold text-[#6D001A]">{row.size_label}</td>
                          <td className="border border-[#282B4A]/12 p-3">{displayCm(row.chest_cm, inches)}</td>
                          <td className="border border-[#282B4A]/12 p-3">{displayCm(row.waist_cm, inches)}</td>
                          <td className="border border-[#282B4A]/12 p-3">{displayCm(row.length_cm, inches)}</td>
                          <td className="border border-[#282B4A]/12 p-3">{displayCm(row.shoulder_cm, inches)}</td>
                          <td className="border border-[#282B4A]/12 p-3">{displayCm(row.inseam_cm, inches)}</td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
