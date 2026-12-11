"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ArrowUpRight, Check } from "lucide-react";
import { deleteAdminRecord, saveAdminRecord } from "@/app/(admin)/actions";
import { partitionAdminBanners } from "@/lib/brand/category-banners";

type Banner = {
  id: string;
  category_slug?: string | null;
  title: string;
  subtitle: string | null;
  image_desktop_url: string;
  image_mobile_url: string | null;
  cta_text: string | null;
  cta_url: string | null;
  starts_at: string | null;
  ends_at: string | null;
  position: number;
  is_active: boolean;
};

type CategoryOption = {
  slug: string;
  name: string;
  is_active: boolean;
};

type BannerDraft = Omit<Banner, "id" | "position"> & { id?: string };
type UploadEnvelope = { ok: true; data: { url: string } } | { ok: false; error: { message: string } };
type NoticeBanner = { tone: "success" | "error"; text: string } | null;

function emptyDraft(categorySlug: string | null): BannerDraft {
  return {
    category_slug: categorySlug,
    title: "",
    subtitle: "",
    image_desktop_url: "",
    image_mobile_url: null,
    cta_text: "Shop now",
    cta_url: categorySlug ? (categorySlug === "all" ? "/shop/all?sort=newest" : `/category/${categorySlug}?sort=newest`) : "/shop?sort=newest",
    starts_at: null,
    ends_at: null,
    is_active: false,
  };
}

function localDateTime(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function bannerDraft(banner: Banner | undefined, categorySlug: string | null): BannerDraft {
  return banner
    ? {
        id: banner.id,
        category_slug: banner.category_slug ?? categorySlug,
        title: banner.title,
        subtitle: banner.subtitle ?? "",
        image_desktop_url: banner.image_desktop_url,
        image_mobile_url: banner.image_mobile_url,
        cta_text: banner.cta_text ?? "Shop now",
        cta_url:
          banner.cta_url ??
          (categorySlug ? (categorySlug === "all" ? "/shop/all?sort=newest" : `/category/${categorySlug}?sort=newest`) : "/shop?sort=newest"),
        starts_at: banner.starts_at,
        ends_at: banner.ends_at,
        is_active: banner.is_active,
      }
    : emptyDraft(categorySlug);
}

function buildSlotsForScope(allBanners: Banner[], categorySlug: string | null): BannerDraft[] {
  const scoped = partitionAdminBanners(allBanners, categorySlug);
  const slotCount = categorySlug === null ? 4 : 1;
  return Array.from({ length: slotCount }, (_, position) =>
    bannerDraft(
      scoped.find((banner) => banner.position === position),
      categorySlug,
    ),
  );
}

export function BannerManager({
  initialBanners,
  categories = [],
}: {
  initialBanners: Banner[];
  categories?: CategoryOption[];
}) {
  const [allBanners, setAllBanners] = useState<Banner[]>(initialBanners);
  const [selectedScope, setSelectedScope] = useState<string | null>(null);
  const [slots, setSlots] = useState<BannerDraft[]>(() => buildSlotsForScope(initialBanners, null));
  const [files, setFiles] = useState<Array<{ desktop?: File; mobile?: File }>>(() => Array.from({ length: 4 }, () => ({})));
  const [localPreviews, setLocalPreviews] = useState<Array<string | undefined>>(() => Array.from({ length: 4 }, () => undefined));
  const previewUrls = useRef<Array<string | undefined>>(Array.from({ length: 4 }, () => undefined));
  const [busySlot, setBusySlot] = useState<number | null>(null);
  const [notice, setNotice] = useState<NoticeBanner>(null);

  const categoryChoices = useMemo(() => {
    const base = new Map<string, string>([
      ["shirts", "Shirts (/category/shirts)"],
      ["pants", "Pants (/category/pants)"],
      ["t-shirts", "T-Shirts (/category/t-shirts)"],
      ["cotton-pants", "Cotton Pants (/category/cotton-pants)"],
      ["all", "All Categories (/shop/all)"],
    ]);
    for (const cat of categories) {
      if (!cat.is_active) continue;
      if (!base.has(cat.slug)) {
        base.set(cat.slug, `${cat.name} (/category/${cat.slug})`);
      }
    }
    return [...base.entries()].map(([slug, label]) => ({
      slug,
      label,
      activeCount: allBanners.filter((b) => b.category_slug === slug && b.is_active).length,
    }));
  }, [categories, allBanners]);

  const maxSlots = selectedScope === null ? 4 : 1;
  const activeCount = slots.filter((slot) => slot.is_active && slot.image_desktop_url).length;
  const scopeLabel =
    selectedScope === null
      ? "Homepage Banner"
      : categoryChoices.find((c) => c.slug === selectedScope)?.label ?? selectedScope;

  useEffect(() => () => { for (const url of previewUrls.current) if (url) URL.revokeObjectURL(url); }, []);

  function switchScope(nextScope: string | null) {
    for (const url of previewUrls.current) if (url) URL.revokeObjectURL(url);
    previewUrls.current = Array.from({ length: 4 }, () => undefined);
    setLocalPreviews(Array.from({ length: 4 }, () => undefined));
    setFiles(Array.from({ length: 4 }, () => ({})));
    setNotice(null);
    setSelectedScope(nextScope);
    setSlots(buildSlotsForScope(allBanners, nextScope));
  }

  function updateSlot(index: number, changes: Partial<BannerDraft>) {
    setSlots((current) => current.map((slot, slotIndex) => (slotIndex === index ? { ...slot, ...changes } : slot)));
  }

  function updateFile(index: number, type: "desktop" | "mobile", file?: File) {
    if (type === "desktop") {
      const previews = [...previewUrls.current];
      if (previews[index]) URL.revokeObjectURL(previews[index]);
      previews[index] = file ? URL.createObjectURL(file) : undefined;
      previewUrls.current = previews;
      setLocalPreviews(previews);
    }
    setFiles((current) => current.map((entry, slotIndex) => (slotIndex === index ? { ...entry, [type]: file } : entry)));
  }

  async function upload(file: File) {
    const formData = new FormData();
    formData.set("file", file);
    const response = await fetch("/api/admin/uploads/banners", { method: "POST", body: formData });
    const result = (await response.json()) as UploadEnvelope;
    if (!response.ok || !result.ok) throw new Error(result.ok ? "Image upload failed." : result.error.message);
    return result.data.url;
  }

  async function saveSlot(index: number) {
    const slot = slots[index];
    const ctaText = slot.cta_text?.trim() ?? "";
    const ctaUrl = slot.cta_url?.trim() ?? "";
    if (!slot.title.trim()) {
      setNotice({ tone: "error", text: `Slide ${index + 1}: enter a Main Title before saving.` });
      return;
    }
    if (!slot.image_desktop_url && !files[index]?.desktop) {
      setNotice({ tone: "error", text: `Slide ${index + 1}: choose a wide photo from your computer before saving.` });
      return;
    }
    if (!ctaText || !ctaUrl) {
      setNotice({ tone: "error", text: `Slide ${index + 1}: keep Button Text and Button Link filled in.` });
      return;
    }

    setBusySlot(index);
    setNotice(null);
    try {
      const desktopUrl = files[index]?.desktop ? await upload(files[index].desktop) : slot.image_desktop_url;
      const mobileUrl = files[index]?.mobile ? await upload(files[index].mobile) : slot.image_mobile_url;
      const saved = (await saveAdminRecord({
        entity: "banners",
        id: slot.id,
        value: {
          ...(slot.id ? { id: slot.id } : {}),
          category_slug: selectedScope,
          title: slot.title.trim(),
          subtitle: slot.subtitle?.trim() || null,
          image_desktop_url: desktopUrl,
          image_mobile_url: mobileUrl || null,
          cta_text: ctaText,
          cta_url: ctaUrl,
          position: index,
          is_active: slot.is_active,
          starts_at: slot.starts_at,
          ends_at: slot.ends_at,
        },
      })) as Banner;

      setAllBanners((current) => {
        const filtered = current.filter((item) => item.id !== saved.id);
        return [...filtered, saved];
      });
      setSlots((current) => current.map((draft, slotIndex) => (slotIndex === index ? bannerDraft(saved, selectedScope) : draft)));
      updateFile(index, "desktop");
      updateFile(index, "mobile");
      setNotice({
        tone: "success",
        text: `Slide ${index + 1} saved for ${selectedScope ? scopeLabel : "Homepage"}. Storefront updates right away.`,
      });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : `Slide ${index + 1} could not be saved.` });
    } finally {
      setBusySlot(null);
    }
  }

  async function removeSlot(index: number) {
    const slot = slots[index];
    if (!slot.id) {
      updateSlot(index, emptyDraft(selectedScope));
      updateFile(index, "desktop");
      updateFile(index, "mobile");
      setNotice({ tone: "success", text: `Slide ${index + 1} cleared.` });
      return;
    }
    setBusySlot(index);
    setNotice(null);
    try {
      await deleteAdminRecord({ entity: "banners", id: slot.id });
      setAllBanners((current) => current.filter((item) => item.id !== slot.id));
      setSlots((current) => current.map((draft, slotIndex) => (slotIndex === index ? emptyDraft(selectedScope) : draft)));
      updateFile(index, "desktop");
      updateFile(index, "mobile");
      setNotice({ tone: "success", text: `Slide ${index + 1} removed.` });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : `Slide ${index + 1} could not be removed.` });
    } finally {
      setBusySlot(null);
    }
  }

  const liveHref = selectedScope === null ? "/" : selectedScope === "all" ? "/shop/all" : `/category/${selectedScope}`;

  return (
    <section className="admin-brand-panel admin-banner-manager space-y-5" aria-labelledby="admin-banners-title">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="admin-eyebrow">Homepage & Category Sliders</p>
          <h2 id="admin-banners-title">
            {selectedScope === null ? "Homepage Banners" : `Category Banners · ${scopeLabel}`}
          </h2>
          <p>
            {selectedScope === null
              ? "Upload up to 4 wide campaign slides for the homepage slider."
              : "Upload the campaign banner shown at the top of this category page."}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link href={liveHref} target="_blank" className="admin-secondary-button">
            <span>Preview Page</span>
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
          <span className="admin-banner-count">{activeCount} of {maxSlots} live</span>
        </div>
      </header>

      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
        <button
          type="button"
          onClick={() => switchScope(null)}
          className={selectedScope === null ? "admin-primary-button" : "admin-secondary-button"}
        >
          Homepage Hero
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="admin-banner-category-select" className="text-xs font-semibold uppercase tracking-wider text-neutral-600">
            Category Page:
          </label>
          <select
            id="admin-banner-category-select"
            value={selectedScope ?? ""}
            onChange={(event) => {
              const val = event.target.value;
              switchScope(val ? val : null);
            }}
            className="min-h-[38px] rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-sm font-medium text-neutral-900"
          >
            <option value="">-- Select category to edit banner slides --</option>
            {categoryChoices.map((choice) => (
              <option key={choice.slug} value={choice.slug}>
                {choice.label} ({choice.activeCount} live)
              </option>
            ))}
          </select>
        </div>
      </div>

      {notice && (
        <div
          role={notice.tone === "error" ? "alert" : "status"}
          className={`admin-toast-banner ${notice.tone === "error" ? "is-error" : "is-success"}`}
        >
          {notice.tone === "error" ? <AlertCircle size={15} aria-hidden="true" /> : <Check size={15} aria-hidden="true" />}
          <span>{notice.text}</span>
        </div>
      )}

      <div className="admin-banner-grid">
        {slots.map((slot, index) => {
          const preview = localPreviews[index] ?? slot.image_desktop_url;
          return (
            <article className="admin-banner-card" key={`${selectedScope ?? "home"}-slide-${index}`}>
              <div className="admin-banner-card-heading">
                <span>Slide {index + 1}</span>
                <label className="admin-banner-active">
                  <input
                    type="checkbox"
                    checked={slot.is_active}
                    onChange={(event) => updateSlot(index, { is_active: event.target.checked })}
                  />
                  {selectedScope ? "Show in Category" : "Show on Homepage"}
                </label>
              </div>
              <div className="admin-banner-preview">
                {preview ? (
                  <Image
                    src={preview}
                    alt={`Preview of banner slide ${index + 1}`}
                    fill
                    sizes="(max-width: 700px) 100vw, (max-width: 1100px) 50vw, 25vw"
                    unoptimized={preview.startsWith("blob:")}
                  />
                ) : (
                  <span>Upload a wide campaign photo</span>
                )}
              </div>
              <div className="admin-banner-fields">
                <label>
                  Main Title *
                  <input
                    maxLength={160}
                    value={slot.title}
                    onChange={(event) => updateSlot(index, { title: event.target.value })}
                    placeholder={selectedScope ? `e.g. ${selectedScope} Collection` : "e.g. New Season Menswear"}
                  />
                </label>
                <label>
                  Short Subtitle
                  <input
                    maxLength={250}
                    value={slot.subtitle ?? ""}
                    onChange={(event) => updateSlot(index, { subtitle: event.target.value })}
                    placeholder="Optional short tagline"
                  />
                </label>
                <label>
                  Computer / Wide Photo *
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => updateFile(index, "desktop", event.target.files?.[0])} />
                </label>
                <label>
                  Phone Photo <span className="admin-banner-optional">optional</span>
                  <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => updateFile(index, "mobile", event.target.files?.[0])} />
                </label>
                <label>
                  Button Text *
                  <input maxLength={80} required value={slot.cta_text ?? ""} onChange={(event) => updateSlot(index, { cta_text: event.target.value })} placeholder="Shop now" />
                </label>
                <label>
                  Button Destination Link *
                  <input maxLength={500} required value={slot.cta_url ?? ""} onChange={(event) => updateSlot(index, { cta_url: event.target.value })} placeholder="/shop" />
                </label>

                <details className="admin-advanced-box">
                  <summary>Schedule Dates (Optional)</summary>
                  <div className="grid gap-2 pt-2">
                    <label>
                      Start Showing On
                      <input
                        type="datetime-local"
                        value={localDateTime(slot.starts_at)}
                        onChange={(event) => updateSlot(index, { starts_at: event.target.value ? new Date(event.target.value).toISOString() : null })}
                      />
                    </label>
                    <label>
                      Hide Automatically After
                      <input
                        type="datetime-local"
                        value={localDateTime(slot.ends_at)}
                        onChange={(event) => updateSlot(index, { ends_at: event.target.value ? new Date(event.target.value).toISOString() : null })}
                      />
                    </label>
                  </div>
                </details>
              </div>
              <footer>
                <button className="admin-primary-button" type="button" disabled={busySlot !== null} onClick={() => void saveSlot(index)}>
                  {busySlot === index ? "Saving..." : "Save Banner"}
                </button>
                <button className="admin-secondary-button" type="button" disabled={busySlot !== null} onClick={() => void removeSlot(index)}>
                  {slot.id ? "Remove" : "Clear"}
                </button>
              </footer>
            </article>
          );
        })}
      </div>
    </section>
  );
}
