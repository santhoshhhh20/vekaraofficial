"use client";

import { useState } from "react";
import { saveAdminRecord } from "@/app/(admin)/actions";

type Category = { id: string; name: string; slug: string; parent_id: string | null; sort_order: number; is_active: boolean };
const slugify = (value: string) => value.toLowerCase().trim().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function CategoryEditor({ initialCategories }: { initialCategories: Category[] }) {
  const [categories, setCategories] = useState(initialCategories);
  const [draft, setDraft] = useState({ name: "", slug: "", parent_id: "" });
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  async function update(category: Category) {
    setBusyId(category.id); setNotice("");
    try { await saveAdminRecord({ entity: "categories", id: category.id, value: category }); setNotice(`${category.name} saved.`); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Could not save category."); }
    finally { setBusyId(null); }
  }
  async function addCategory(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusyId("new"); setNotice("");
    try { const created = await saveAdminRecord({ entity: "categories", value: { name: draft.name, slug: slugify(draft.slug || draft.name), parent_id: draft.parent_id || null, sort_order: 0, is_active: true } }) as Category; setCategories((current) => [...current, created].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))); setDraft({ name: "", slug: "", parent_id: "" }); setNotice("Category added."); }
    catch (error) { setNotice(error instanceof Error ? error.message : "Could not add category."); }
    finally { setBusyId(null); }
  }
  return <div className="admin-category-page">
    <section className="admin-brand-panel"><header><div><p className="admin-eyebrow">Catalog structure</p><h1>Categories</h1><p>Group products by placing categories beneath a parent group.</p></div></header>
      <form className="admin-category-new" onSubmit={(event) => void addCategory(event)}><label>Category name<input required value={draft.name} onChange={(event) => setDraft({ ...draft, name: event.target.value, slug: draft.slug || slugify(event.target.value) })} /></label><label>Slug<input required pattern="[a-z0-9]+(-[a-z0-9]+)*" value={draft.slug} onChange={(event) => setDraft({ ...draft, slug: slugify(event.target.value) })} /></label><label>Parent group<select value={draft.parent_id} onChange={(event) => setDraft({ ...draft, parent_id: event.target.value })}><option value="">Top level</option>{categories.filter((category) => !category.parent_id && category.is_active).map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}</select></label><button className="admin-primary-button" type="submit" disabled={busyId === "new"}>{busyId === "new" ? "Adding…" : "Add category"}</button></form>
    </section>
    <div className="admin-category-list">{categories.map((category) => <article className="admin-category-row" key={category.id}><label>Name<input value={category.name} onChange={(event) => setCategories((items) => items.map((item) => item.id === category.id ? { ...item, name: event.target.value } : item))} /></label><label>Slug<input value={category.slug} onChange={(event) => setCategories((items) => items.map((item) => item.id === category.id ? { ...item, slug: slugify(event.target.value) } : item))} /></label><label>Parent<select value={category.parent_id ?? ""} onChange={(event) => setCategories((items) => items.map((item) => item.id === category.id ? { ...item, parent_id: event.target.value || null } : item))}><option value="">Top level</option>{categories.filter((parent) => !parent.parent_id && parent.id !== category.id).map((parent) => <option key={parent.id} value={parent.id}>{parent.name}</option>)}</select></label><label className="admin-category-active"><input type="checkbox" checked={category.is_active} onChange={(event) => setCategories((items) => items.map((item) => item.id === category.id ? { ...item, is_active: event.target.checked } : item))} /> Active</label><button type="button" className="admin-secondary-button" disabled={busyId === category.id} onClick={() => void update(category)}>{busyId === category.id ? "Saving…" : "Save"}</button></article>)}</div>
    {notice && <p role="status" className="admin-settings-notice">{notice}</p>}
  </div>;
}
