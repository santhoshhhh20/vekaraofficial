"use client";

import Image from "next/image";
import { useState } from "react";
import { AlertCircle, Check, FolderPlus, ImagePlus } from "lucide-react";
import { saveAdminRecord } from "@/app/(admin)/actions";

export type AdminCategoryFullRow = {
  id: string;
  name: string;
  slug: string;
  parent_id: string | null;
  sort_order: number;
  is_active: boolean;
};

type NoticeBanner = {
  tone: "success" | "error";
  text: string;
} | null;

function toSlug(value: string) {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function AdminCategoriesMapper({
  initialCategories,
  initialCategoryImages,
}: {
  initialCategories: AdminCategoryFullRow[];
  initialCategoryImages: Record<string, string>;
}) {
  const [categories, setCategories] = useState(initialCategories);
  const [imageMap, setImageMap] = useState<Record<string, string>>(initialCategoryImages);
  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newParentId, setNewParentId] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeBanner>(null);

  const parents = categories.filter((c) => c.parent_id === null);

  async function saveCategory(cat: AdminCategoryFullRow) {
    if (!cat.name.trim()) {
      setNotice({ tone: "error", text: "Category name cannot be empty." });
      return;
    }
    setBusyId(cat.id);
    setNotice(null);
    try {
      const saved = (await saveAdminRecord({
        entity: "categories",
        id: cat.id,
        value: {
          name: cat.name.trim(),
          slug: cat.slug,
          parent_id: cat.parent_id,
          sort_order: cat.sort_order,
          is_active: cat.is_active,
        },
      })) as AdminCategoryFullRow;
      setCategories((prev) => prev.map((row) => (row.id === saved.id ? saved : row)));
      setNotice({ tone: "success", text: `Saved "${saved.name}". Store menu updated.` });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not save category." });
    } finally {
      setBusyId(null);
    }
  }

  async function createCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!newName.trim()) {
      setNotice({ tone: "error", text: "Enter a category name before adding." });
      return;
    }
    setBusyId("new");
    setNotice(null);
    try {
      const saved = (await saveAdminRecord({
        entity: "categories",
        value: {
          name: newName.trim(),
          slug: toSlug(newSlug || newName),
          parent_id: newParentId || null,
          sort_order: categories.length + 1,
          is_active: true,
        },
      })) as AdminCategoryFullRow;
      setCategories((prev) => [...prev, saved]);
      setNewName("");
      setNewSlug("");
      setNewParentId("");
      setNotice({ tone: "success", text: `Created category "${saved.name}".` });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not create category." });
    } finally {
      setBusyId(null);
    }
  }

  async function uploadCategoryThumbnail(slug: string, catName: string, file?: File) {
    if (!file) return;
    setBusyId(`img-${slug}`);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.set("file", file);
      const res = await fetch("/api/admin/uploads/product-images", { method: "POST", body: formData });
      const json = (await res.json()) as { ok: boolean; data?: { url: string }; error?: { message?: string } };
      if (!res.ok || !json.ok || !json.data) throw new Error(json.error?.message ?? "Upload failed.");
      const nextMap = { ...imageMap, [slug]: json.data.url };
      await saveAdminRecord({
        entity: "site_settings",
        value: { key: "category_images", value: nextMap },
      });
      setImageMap(nextMap);
      setNotice({ tone: "success", text: `Updated photo for "${catName}" on the live website.` });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not upload category photo." });
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="admin-panel-stack" aria-label="Categories and thumbnails">
      <div className="admin-section-bar">
        <div>
          <p className="admin-eyebrow">Store Categories</p>
          <h2>Categories &amp; Tile Photos</h2>
          <p className="admin-subcopy">
            Rename clothing categories, choose whether they appear in your menu, and upload category photos from your computer.
          </p>
        </div>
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

      <form className="admin-subpanel space-y-3" onSubmit={(e) => void createCategory(e)}>
        <div className="grid gap-3 sm:grid-cols-3 sm:items-end">
          <label className="sf-field">
            <span>New Category Name *</span>
            <input
              className="store-input"
              required
              placeholder="e.g. Overshirts"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                setNewSlug(toSlug(e.target.value));
              }}
            />
          </label>
          <label className="sf-field">
            <span>Place Under Group</span>
            <select className="store-input" value={newParentId} onChange={(e) => setNewParentId(e.target.value)}>
              <option value="">Main Top-Level Category</option>
              {parents.map((p) => (
                <option key={p.id} value={p.id}>
                  Inside {p.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="admin-primary-btn" disabled={busyId === "new"}>
            <FolderPlus size={16} aria-hidden="true" />
            <span>{busyId === "new" ? "Adding..." : "Add Category"}</span>
          </button>
        </div>

        <details className="admin-advanced-box">
          <summary>Web Link Preview (Optional): /shop?category={newSlug || "auto-generated"}</summary>
          <div className="pt-2">
            <label className="sf-field">
              <span>Custom Web Link (URL Slug)</span>
              <input className="store-input" value={newSlug} onChange={(e) => setNewSlug(toSlug(e.target.value))} placeholder="auto-generated" />
            </label>
          </div>
        </details>
      </form>

      <div className="admin-categories-cards">
        {categories.map((cat) => {
          const thumbUrl = imageMap[cat.slug];
          return (
            <article key={cat.id} className="admin-category-tile-card">
              <div className="admin-category-thumb-wrap">
                {thumbUrl ? (
                  <Image src={thumbUrl} alt={cat.name} fill sizes="120px" className="object-cover" />
                ) : (
                  <span className="text-[11px] font-medium text-[#282B4A]/55">No photo</span>
                )}
                <label className="admin-thumb-upload-pill">
                  <ImagePlus size={13} aria-hidden="true" />
                  <span>{busyId === `img-${cat.slug}` ? "Uploading..." : "Change Photo"}</span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={busyId === `img-${cat.slug}`}
                    onChange={(e) => void uploadCategoryThumbnail(cat.slug, cat.name, e.target.files?.[0])}
                  />
                </label>
              </div>

              <div className="grid flex-1 gap-2 sm:grid-cols-2">
                <label className="sf-field">
                  <span>Category Name</span>
                  <input
                    className="store-input"
                    value={cat.name}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCategories((prev) => prev.map((r) => (r.id === cat.id ? { ...r, name: val } : r)));
                    }}
                  />
                </label>
                <label className="sf-field">
                  <span>Group Under</span>
                  <select
                    className="store-input"
                    value={cat.parent_id ?? ""}
                    onChange={(e) => {
                      const val = e.target.value || null;
                      setCategories((prev) => prev.map((r) => (r.id === cat.id ? { ...r, parent_id: val } : r)));
                    }}
                  >
                    <option value="">Main Category</option>
                    {parents
                      .filter((p) => p.id !== cat.id)
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                  </select>
                </label>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 sm:col-span-2">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#282B4A]">
                    <input
                      type="checkbox"
                      checked={cat.is_active}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setCategories((prev) => prev.map((r) => (r.id === cat.id ? { ...r, is_active: checked } : r)));
                      }}
                    />
                    <span>Show in Store Menu</span>
                  </label>
                  <button
                    type="button"
                    className="admin-mini-save"
                    disabled={busyId === cat.id}
                    onClick={() => void saveCategory(cat)}
                  >
                    {busyId === cat.id ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
