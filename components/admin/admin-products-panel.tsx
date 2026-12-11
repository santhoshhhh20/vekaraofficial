"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";
import { AlertCircle, ArrowDown, ArrowUp, Check, ImagePlus, Layers, PackagePlus, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { createAdminProductWithDetails, deleteAdminRecordSafe, saveAdminRecordSafe } from "@/app/(admin)/actions";
import { buildSafeSlug } from "@/lib/admin/product-helpers";
import { formatINR } from "@/lib/money";

export type AdminProductRow = {
  id: string;
  brand_id: string;
  category_id: string;
  name: string;
  slug: string;
  description: string | null;
  fabric: string | null;
  fit: string | null;
  color: string | null;
  mrp_paise: number;
  price_paise: number;
  gst_rate: number;
  status: string;
  tags: string[];
};

export type AdminVariantRow = {
  id: string;
  product_id: string;
  sku: string;
  size: string;
  color: string | null;
  stock_qty: number;
  reserved_qty: number;
  weight_grams: number;
  is_active: boolean;
};

export type AdminImageRow = {
  id: string;
  product_id: string;
  url: string;
  position: number;
  alt_text: string | null;
};

export type AdminBrandRow = { id: string; name: string; slug: string };
export type AdminCategoryRow = { id: string; name: string; slug: string; parent_id: string | null };

type NoticeBanner = {
  tone: "success" | "error";
  text: string;
} | null;

type StagedDraftPhoto = {
  id: string;
  file: File;
  previewUrl: string;
};

const PRESET_SIZES = ["S", "M", "L", "XL", "XXL", "28", "30", "32", "34", "36", "Free Size"] as const;
const DEFAULT_NEW_SIZE_QUANTITIES: Record<string, number> = { M: 10, L: 10, XL: 10 };

function toSlug(value: string) {
  return buildSafeSlug(value);
}

function statusLabel(status: string): string {
  if (status === "active") return "Live on Store";
  if (status === "draft") return "Hidden";
  return "Archived";
}

function buildProductFormDefaults(
  product: AdminProductRow | null,
  brands: AdminBrandRow[],
  categories: AdminCategoryRow[],
) {
  const defaultBrandId = brands[0]?.id ?? "";
  const defaultCategoryId = categories.find((c) => c.parent_id !== null)?.id ?? categories[0]?.id ?? "";
  if (!product) {
    return {
      name: "",
      slug: "",
      brandId: defaultBrandId,
      categoryId: defaultCategoryId,
      mrpInr: "2499",
      priceInr: "1999",
      gstRate: "12",
      status: "active" as const,
      fabric: "100% Combed Cotton",
      fit: "Regular Fit",
      color: "",
      description: "",
      tagsText: "new-arrival",
      newVariantSku: "",
      newVariantColor: "",
    };
  }
  return {
    name: product.name,
    slug: product.slug,
    brandId: product.brand_id,
    categoryId: product.category_id,
    mrpInr: String(Math.round(product.mrp_paise / 100)),
    priceInr: String(Math.round(product.price_paise / 100)),
    gstRate: String(product.gst_rate ?? 12),
    status: ((product.status as "draft" | "active" | "archived") ?? "active"),
    fabric: product.fabric ?? "",
    fit: product.fit ?? "",
    color: product.color ?? "",
    description: product.description ?? "",
    tagsText: (product.tags ?? []).join(", "),
    newVariantSku: `${toSlug(product.slug).toUpperCase().slice(0, 12)}-M`,
    newVariantColor: product.color ?? "",
  };
}

export function AdminProductsPanel({
  initialProducts,
  initialVariants,
  initialImages,
  brands,
  categories,
  initialLowStockOnly = false,
  initialOpenProductId = null,
}: {
  initialProducts: AdminProductRow[];
  initialVariants: AdminVariantRow[];
  initialImages: AdminImageRow[];
  brands: AdminBrandRow[];
  categories: AdminCategoryRow[];
  initialLowStockOnly?: boolean;
  initialOpenProductId?: string | null;
}) {
  const initialProduct = useMemo(
    () => (initialOpenProductId ? initialProducts.find((p) => p.id === initialOpenProductId) ?? null : null),
    [initialOpenProductId, initialProducts],
  );
  const initialForm = useMemo(
    () => buildProductFormDefaults(initialProduct, brands, categories),
    [initialProduct, brands, categories],
  );

  const [products, setProducts] = useState(initialProducts);
  const [variants, setVariants] = useState(initialVariants);
  const [images, setImages] = useState(initialImages);
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [brandFilter, setBrandFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(initialLowStockOnly);
  const [visibleLimit, setVisibleLimit] = useState(24);
  const [editingId, setEditingId] = useState<string | "new" | null>(initialProduct?.id ?? null);
  const [busy, setBusy] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [notice, setNotice] = useState<NoticeBanner>(null);

  // Editor form state
  const [name, setName] = useState(initialForm.name);
  const [slug, setSlug] = useState(initialForm.slug);
  const [brandId, setBrandId] = useState(initialForm.brandId);
  const [categoryId, setCategoryId] = useState(initialForm.categoryId);
  const [mrpInr, setMrpInr] = useState(initialForm.mrpInr);
  const [priceInr, setPriceInr] = useState(initialForm.priceInr);
  const [gstRate, setGstRate] = useState(initialForm.gstRate);
  const [status, setStatus] = useState<"draft" | "active" | "archived">(initialForm.status);
  const [fabric, setFabric] = useState(initialForm.fabric);
  const [fit, setFit] = useState(initialForm.fit);
  const [color, setColor] = useState(initialForm.color);
  const [description, setDescription] = useState(initialForm.description);
  const [tagsText, setTagsText] = useState(initialForm.tagsText);
  const [newVariantSize, setNewVariantSize] = useState("M");
  const [newVariantSku, setNewVariantSku] = useState(initialForm.newVariantSku);
  const [newVariantColor, setNewVariantColor] = useState(initialForm.newVariantColor);
  const [newVariantStock, setNewVariantStock] = useState("10");
  const [draftSizeQuantities, setDraftSizeQuantities] = useState<Record<string, number>>(DEFAULT_NEW_SIZE_QUANTITIES);
  const [draftPhotos, setDraftPhotos] = useState<StagedDraftPhoto[]>([]);
  const draftPhotosRef = useRef<StagedDraftPhoto[]>([]);
  const editorScrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    draftPhotosRef.current = draftPhotos;
  }, [draftPhotos]);

  useEffect(() => {
    if (notice && editingId) {
      editorScrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [notice, editingId]);

  useEffect(() => {
    return () => {
      for (const item of draftPhotosRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const brandMap = useMemo(() => new Map(brands.map((b) => [b.id, b.name])), [brands]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c.name])), [categories]);

  const imagesByProduct = useMemo(() => {
    const map = new Map<string, AdminImageRow[]>();
    for (const image of images) {
      const list = map.get(image.product_id) ?? [];
      list.push(image);
      list.sort((a, b) => a.position - b.position);
      map.set(image.product_id, list);
    }
    return map;
  }, [images]);

  const variantsByProduct = useMemo(() => {
    const map = new Map<string, AdminVariantRow[]>();
    for (const variant of variants) {
      const list = map.get(variant.product_id) ?? [];
      list.push(variant);
      map.set(variant.product_id, list);
    }
    return map;
  }, [variants]);

  const lowStockProductIds = useMemo(() => {
    const set = new Set<string>();
    for (const product of products) {
      const prodVars = (variantsByProduct.get(product.id) ?? []).filter((v) => v.is_active);
      if (prodVars.some((v) => Math.max(0, v.stock_qty - v.reserved_qty) <= 3)) {
        set.add(product.id);
      }
    }
    return set;
  }, [products, variantsByProduct]);

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((product) => {
      if (categoryFilter && product.category_id !== categoryFilter) return false;
      if (brandFilter && product.brand_id !== brandFilter) return false;
      if (statusFilter && product.status !== statusFilter) return false;
      if (lowStockOnly && !lowStockProductIds.has(product.id)) return false;
      if (!q) return true;
      const prodVariants = variantsByProduct.get(product.id) ?? [];
      return (
        product.name.toLowerCase().includes(q) ||
        product.slug.toLowerCase().includes(q) ||
        prodVariants.some((v) => v.sku.toLowerCase().includes(q))
      );
    });
  }, [products, query, categoryFilter, brandFilter, statusFilter, lowStockOnly, lowStockProductIds, variantsByProduct]);

  function applyFormState(next: ReturnType<typeof buildProductFormDefaults>) {
    setName(next.name);
    setSlug(next.slug);
    setBrandId(next.brandId);
    setCategoryId(next.categoryId);
    setMrpInr(next.mrpInr);
    setPriceInr(next.priceInr);
    setGstRate(next.gstRate);
    setStatus(next.status);
    setFabric(next.fabric);
    setFit(next.fit);
    setColor(next.color);
    setDescription(next.description);
    setTagsText(next.tagsText);
    setNewVariantSku(next.newVariantSku);
    setNewVariantColor(next.newVariantColor);
    setNotice(null);
  }

  function clearDraftPhotos() {
    setDraftPhotos((prev) => {
      for (const item of prev) URL.revokeObjectURL(item.previewUrl);
      return [];
    });
  }

  function openNewProduct() {
    setEditingId("new");
    applyFormState(buildProductFormDefaults(null, brands, categories));
    setDraftSizeQuantities({ ...DEFAULT_NEW_SIZE_QUANTITIES });
    clearDraftPhotos();
  }

  function openEditProduct(product: AdminProductRow) {
    setEditingId(product.id);
    applyFormState(buildProductFormDefaults(product, brands, categories));
    clearDraftPhotos();
  }

  function stageDraftPhotos(fileList: FileList | null) {
    if (!fileList || !fileList.length) return;
    const next: StagedDraftPhoto[] = [];
    for (const file of Array.from(fileList)) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
        setNotice({ tone: "error", text: `Unsupported file "${file.name}". Upload JPG, PNG, or WebP photos.` });
        continue;
      }
      if (file.size > 10 * 1024 * 1024) {
        setNotice({ tone: "error", text: `"${file.name}" exceeds 10 MB.` });
        continue;
      }
      next.push({
        id: `${file.name}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        previewUrl: URL.createObjectURL(file),
      });
    }
    if (next.length > 0) {
      setDraftPhotos((prev) => [...prev, ...next]);
    }
  }

  function removeDraftPhoto(photoId: string) {
    setDraftPhotos((prev) => {
      const target = prev.find((p) => p.id === photoId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== photoId);
    });
  }

  function toggleDraftSize(sizeLabel: string) {
    setDraftSizeQuantities((prev) => {
      const next = { ...prev };
      if (sizeLabel in next) {
        delete next[sizeLabel];
      } else {
        next[sizeLabel] = 10;
      }
      return next;
    });
  }

  async function saveProductCard(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim() || !brandId || !categoryId) {
      setNotice({ tone: "error", text: "Please enter a product name and select both a brand and category." });
      return;
    }
    const mrpPaise = Math.max(0, Math.round(Number(mrpInr) * 100));
    const pricePaise = Math.max(0, Math.round(Number(priceInr) * 100));
    if (!Number.isFinite(mrpPaise) || !Number.isFinite(pricePaise) || pricePaise <= 0) {
      setNotice({ tone: "error", text: "Please enter valid whole-rupee MRP and Selling Price numbers." });
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const normalizedSlug = slug.trim() ? toSlug(slug) : toSlug(name);
      const parsedTags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      if (editingId === "new") {
        const uploadedImages: Array<{ url: string; alt_text: string }> = [];
        for (let idx = 0; idx < draftPhotos.length; idx += 1) {
          const draft = draftPhotos[idx];
          const formData = new FormData();
          formData.set("file", draft.file);
          const res = await fetch("/api/admin/uploads/product-images", { method: "POST", body: formData });
          const json = (await res.json()) as { ok: boolean; data?: { url: string }; error?: { message?: string } };
          if (!res.ok || !json.ok || !json.data) {
            throw new Error(json.error?.message ?? `Failed uploading photo "${draft.file.name}".`);
          }
          uploadedImages.push({
            url: json.data.url,
            alt_text: `${name.trim()} studio image ${idx + 1}`,
          });
        }

        const selectedVariants = Object.entries(draftSizeQuantities).map(([size, qty]) => ({
          size,
          stock_qty: Math.max(0, Math.round(Number(qty) || 0)),
          color: color.trim() || null,
          weight_grams: 350,
        }));

        const result = await createAdminProductWithDetails({
          product: {
            brand_id: brandId,
            category_id: categoryId,
            name: name.trim(),
            slug: normalizedSlug,
            description: description.trim() || null,
            fabric: fabric.trim() || null,
            fit: fit.trim() || null,
            color: color.trim() || null,
            mrp_paise: Math.max(mrpPaise, pricePaise),
            price_paise: pricePaise,
            gst_rate: Number(gstRate) || 12,
            status,
            tags: parsedTags,
          },
          variants: selectedVariants,
          images: uploadedImages,
        });

        if (!result.ok) {
          setNotice({ tone: "error", text: result.error });
          return;
        }

        const createdBundle = result.data as {
          product: AdminProductRow;
          variants: AdminVariantRow[];
          images: AdminImageRow[];
        };
        setProducts((prev) => [createdBundle.product, ...prev]);
        if (createdBundle.variants.length > 0) {
          setVariants((prev) => [...prev, ...createdBundle.variants]);
        }
        if (createdBundle.images.length > 0) {
          setImages((prev) => [...prev, ...createdBundle.images]);
        }
        clearDraftPhotos();
        setEditingId(createdBundle.product.id);
        setSlug(createdBundle.product.slug);
        setNewVariantSku(`${createdBundle.product.slug.toUpperCase().slice(0, 12)}-M`);
        setNotice({
          tone: "success",
          text: `Created "${createdBundle.product.name}" with ${createdBundle.variants.length} size${createdBundle.variants.length === 1 ? "" : "s"} and ${createdBundle.images.length} photo${createdBundle.images.length === 1 ? "" : "s"}.`,
        });
        return;
      }

      const saveResult = await saveAdminRecordSafe({
        entity: "products",
        id: editingId ?? undefined,
        value: {
          brand_id: brandId,
          category_id: categoryId,
          name: name.trim(),
          slug: normalizedSlug,
          description: description.trim() || null,
          fabric: fabric.trim() || null,
          fit: fit.trim() || null,
          color: color.trim() || null,
          mrp_paise: Math.max(mrpPaise, pricePaise),
          price_paise: pricePaise,
          gst_rate: Number(gstRate) || 12,
          status,
          tags: parsedTags,
        },
      });

      if (!saveResult.ok) {
        setNotice({ tone: "error", text: saveResult.error });
        return;
      }

      const saved = saveResult.data as AdminProductRow;
      setProducts((prev) => prev.map((row) => (row.id === saved.id ? saved : row)));
      setNotice({ tone: "success", text: `Saved "${saved.name}". Your online store is updated immediately.` });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not save this product." });
    } finally {
      setBusy(false);
    }
  }

  async function uploadLocalProductImages(productId: string, fileList: FileList | null) {
    if (!fileList || !fileList.length) return;
    setUploadingImage(true);
    setNotice(null);
    try {
      const existing = imagesByProduct.get(productId) ?? [];
      let nextPos = existing.length ? Math.max(...existing.map((img) => img.position)) + 1 : 0;
      const uploadedRows: AdminImageRow[] = [];

      for (const file of Array.from(fileList)) {
        const formData = new FormData();
        formData.set("file", file);
        const res = await fetch("/api/admin/uploads/product-images", { method: "POST", body: formData });
        const json = (await res.json()) as { ok: boolean; data?: { url: string }; error?: { message?: string } };
        if (!res.ok || !json.ok || !json.data) {
          throw new Error(json.error?.message ?? `Failed uploading ${file.name}`);
        }
        const imgResult = await saveAdminRecordSafe({
          entity: "product_images",
          value: {
            product_id: productId,
            url: json.data.url,
            position: nextPos,
            alt_text: `${name} studio image ${nextPos + 1}`,
          },
        });
        if (!imgResult.ok) {
          throw new Error(imgResult.error);
        }
        uploadedRows.push(imgResult.data as AdminImageRow);
        nextPos += 1;
      }
      setImages((prev) => [...prev, ...uploadedRows]);
      setNotice({
        tone: "success",
        text: `Added ${uploadedRows.length} photo${uploadedRows.length === 1 ? "" : "s"} from your computer.`,
      });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not upload photos." });
    } finally {
      setUploadingImage(false);
    }
  }

  async function swapImageOrder(imgA: AdminImageRow, imgB: AdminImageRow) {
    setBusy(true);
    try {
      const [resA, resB] = await Promise.all([
        saveAdminRecordSafe({
          entity: "product_images",
          id: imgA.id,
          value: { product_id: imgA.product_id, url: imgA.url, position: imgB.position, alt_text: imgA.alt_text },
        }),
        saveAdminRecordSafe({
          entity: "product_images",
          id: imgB.id,
          value: { product_id: imgB.product_id, url: imgB.url, position: imgA.position, alt_text: imgB.alt_text },
        }),
      ]);
      if (!resA.ok || !resB.ok) {
        setNotice({ tone: "error", text: (!resA.ok ? resA.error : !resB.ok ? resB.error : "") || "Could not reorder photos." });
        return;
      }
      const updatedA = resA.data as AdminImageRow;
      const updatedB = resB.data as AdminImageRow;
      setImages((prev) => prev.map((img) => (img.id === updatedA.id ? updatedA : img.id === updatedB.id ? updatedB : img)));
      setNotice({ tone: "success", text: "Photo order updated." });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not reorder photos." });
    } finally {
      setBusy(false);
    }
  }

  async function removeProductImage(imageId: string) {
    setBusy(true);
    try {
      const result = await deleteAdminRecordSafe({ entity: "product_images", id: imageId });
      if (!result.ok) {
        setNotice({ tone: "error", text: result.error });
        return;
      }
      setImages((prev) => prev.filter((img) => img.id !== imageId));
      setNotice({ tone: "success", text: "Photo removed from product." });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not remove photo." });
    } finally {
      setBusy(false);
    }
  }

  async function saveVariantStock(variant: AdminVariantRow) {
    if (variant.stock_qty < variant.reserved_qty) {
      setNotice({
        tone: "error",
        text: `Stock for size ${variant.size} cannot be less than ${variant.reserved_qty} units already reserved in active orders.`,
      });
      return;
    }
    setBusy(true);
    try {
      const result = await saveAdminRecordSafe({
        entity: "product_variants",
        id: variant.id,
        value: {
          product_id: variant.product_id,
          sku: variant.sku,
          size: variant.size,
          color: variant.color,
          stock_qty: variant.stock_qty,
          weight_grams: variant.weight_grams,
          is_active: variant.is_active,
        },
      });
      if (!result.ok) {
        setNotice({ tone: "error", text: result.error });
        return;
      }
      const saved = result.data as AdminVariantRow;
      setVariants((prev) => prev.map((v) => (v.id === saved.id ? saved : v)));
      setNotice({ tone: "success", text: `Updated size ${saved.size} stock to ${saved.stock_qty} units.` });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not save stock update." });
    } finally {
      setBusy(false);
    }
  }

  async function addNewVariant(productId: string) {
    if (!newVariantSize.trim() || !newVariantSku.trim()) {
      setNotice({ tone: "error", text: "Enter both a Size (e.g. L) and an Item Code before adding." });
      return;
    }
    setBusy(true);
    try {
      const result = await saveAdminRecordSafe({
        entity: "product_variants",
        value: {
          product_id: productId,
          sku: newVariantSku.trim().toUpperCase(),
          size: newVariantSize.trim(),
          color: newVariantColor.trim() || null,
          stock_qty: Math.max(0, Math.round(Number(newVariantStock) || 0)),
          weight_grams: 350,
          is_active: true,
        },
      });
      if (!result.ok) {
        setNotice({ tone: "error", text: result.error });
        return;
      }
      const saved = result.data as AdminVariantRow;
      setVariants((prev) => [...prev, saved]);
      setNewVariantSku(`${toSlug(slug || name).toUpperCase().slice(0, 10)}-${Math.floor(Math.random() * 900 + 100)}`);
      setNotice({ tone: "success", text: `Added size ${saved.size} (${saved.sku}) with ${saved.stock_qty} units.` });
    } catch (error) {
      setNotice({ tone: "error", text: error instanceof Error ? error.message : "Could not add this size." });
    } finally {
      setBusy(false);
    }
  }

  function clearFilters() {
    setQuery("");
    setCategoryFilter("");
    setBrandFilter("");
    setStatusFilter("");
    setLowStockOnly(false);
    setVisibleLimit(24);
  }

  const editingProduct = editingId && editingId !== "new" ? products.find((p) => p.id === editingId) ?? null : null;
  const editingImages = editingProduct ? imagesByProduct.get(editingProduct.id) ?? [] : [];
  const editingVariants = editingProduct ? variantsByProduct.get(editingProduct.id) ?? [] : [];
  const hasActiveFilters = Boolean(query || categoryFilter || brandFilter || statusFilter || lowStockOnly);

  return (
    <section className="admin-panel-stack" aria-label="Product catalog manager">
      <div className="admin-section-bar">
        <div>
          <p className="admin-eyebrow">Product Catalog</p>
          <h2>Products, Prices &amp; Stock</h2>
          <p className="admin-subcopy">
            Add new clothing items, update prices, upload photos from your computer, and adjust available sizes cleanly.
          </p>
        </div>
        <button type="button" className="admin-primary-btn" onClick={openNewProduct}>
          <PackagePlus size={16} aria-hidden="true" />
          <span>Add New Product</span>
        </button>
      </div>

      {notice && (
        <div
          role={notice.tone === "error" ? "alert" : "status"}
          className={`admin-toast-banner ${notice.tone === "error" ? "is-error" : "is-success"}`}
        >
          {notice.tone === "error" ? <AlertCircle size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
          <span>{notice.text}</span>
          <button
            type="button"
            className="ml-auto text-xs font-semibold underline opacity-80 hover:opacity-100"
            onClick={() => setNotice(null)}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="admin-filter-toolbar">
        <label className="admin-search-input">
          <Search size={16} aria-hidden="true" />
          <input
            placeholder="Search by product name or item code..."
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setVisibleLimit(24);
            }}
          />
        </label>
        <select aria-label="Filter by category" value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
          <option value="">All Categories ({categories.length})</option>
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name}
            </option>
          ))}
        </select>
        <select aria-label="Filter by brand" value={brandFilter} onChange={(event) => setBrandFilter(event.target.value)}>
          <option value="">All Brands ({brands.length})</option>
          {brands.map((brand) => (
            <option key={brand.id} value={brand.id}>
              {brand.name}
            </option>
          ))}
        </select>
        <select aria-label="Filter by visibility" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="">All Visibility</option>
          <option value="active">Live on Store</option>
          <option value="draft">Hidden Drafts</option>
          <option value="archived">Archived</option>
        </select>
        <button
          type="button"
          className={`admin-filter-chip ${lowStockOnly ? "is-active" : ""}`}
          onClick={() => {
            setLowStockOnly((prev) => !prev);
            setVisibleLimit(24);
          }}
        >
          <span>Low Stock ({lowStockProductIds.size})</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-[#282B4A]/70">
          Showing {Math.min(visibleLimit, filteredProducts.length)} of {filteredProducts.length} products
        </p>
        {hasActiveFilters && (
          <button type="button" className="text-xs font-semibold text-[#111827] underline" onClick={clearFilters}>
            Reset all filters
          </button>
        )}
      </div>

      {!filteredProducts.length ? (
        <div className="admin-empty-card">
          <h3>No matching products found</h3>
          <p>Try clearing your search or category filter, or add a new product using the button above.</p>
          {hasActiveFilters && (
            <button type="button" className="admin-secondary-button" onClick={clearFilters}>
              Show all products
            </button>
          )}
        </div>
      ) : (
        <div className="admin-products-grid">
          {filteredProducts.slice(0, visibleLimit).map((product) => {
            const prodImgs = imagesByProduct.get(product.id) ?? [];
            const prodVars = variantsByProduct.get(product.id) ?? [];
            const totalStock = prodVars.reduce((sum, v) => sum + Math.max(0, v.stock_qty - v.reserved_qty), 0);
            const isLowStock = lowStockProductIds.has(product.id);
            return (
              <article key={product.id} className="admin-product-card">
                <div className="admin-product-thumb">
                  {prodImgs[0] ? (
                    <Image src={prodImgs[0].url} alt={product.name} fill sizes="240px" className="object-cover" />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-xs text-[#282B4A]/50">No photo yet</div>
                  )}
                  <span className={`admin-status-chip is-${product.status}`}>{statusLabel(product.status)}</span>
                </div>
                <div className="admin-product-info">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#282B4A]/65">
                    {brandMap.get(product.brand_id) ?? "Brand"} · {categoryMap.get(product.category_id) ?? "Category"}
                  </span>
                  <h3>{product.name}</h3>
                  <div className="flex items-baseline gap-2">
                    <strong className="text-base text-[#111827]">{formatINR(product.price_paise)}</strong>
                    {product.mrp_paise > product.price_paise && (
                      <del className="text-xs text-[#282B4A]/55">{formatINR(product.mrp_paise)}</del>
                    )}
                  </div>
                  <p className="text-xs text-[#282B4A]/70">
                    {prodVars.length} {prodVars.length === 1 ? "size" : "sizes"} · {totalStock} units left · {prodImgs.length}{" "}
                    {prodImgs.length === 1 ? "photo" : "photos"}
                  </p>
                  {isLowStock && <span className="admin-lowstock-pill">Low stock — restock recommended</span>}
                  <button type="button" className="admin-card-edit-btn" onClick={() => openEditProduct(product)}>
                    <Pencil size={14} aria-hidden="true" />
                    <span>Edit Price, Photos &amp; Stock</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {filteredProducts.length > visibleLimit && (
        <div className="flex justify-center pt-2">
          <button type="button" className="admin-secondary-button" onClick={() => setVisibleLimit((n) => n + 24)}>
            Show more products ({filteredProducts.length - visibleLimit} remaining)
          </button>
        </div>
      )}

      {editingId && (
        <div className="qv-backdrop" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) setEditingId(null); }}>
          <div className="admin-editor-modal" role="dialog" aria-modal="true" aria-label="Edit product details">
            <div className="admin-editor-head">
              <div>
                <p className="admin-eyebrow">{editingId === "new" ? "New Product" : "Edit Product"}</p>
                <h3>{editingId === "new" ? "Add a new clothing item" : name}</h3>
              </div>
              <button type="button" className="qv-close-btn" aria-label="Close editor" onClick={() => setEditingId(null)}>
                <X size={20} />
              </button>
            </div>

            <div ref={editorScrollRef} className="admin-editor-scroll">
              {notice && (
                <div
                  role={notice.tone === "error" ? "alert" : "status"}
                  className={`admin-toast-banner ${notice.tone === "error" ? "is-error" : "is-success"}`}
                >
                  {notice.tone === "error" ? <AlertCircle size={16} aria-hidden="true" /> : <Check size={16} aria-hidden="true" />}
                  <span>{notice.text}</span>
                </div>
              )}

              <form className="admin-editor-form" onSubmit={(e) => void saveProductCard(e)}>
                <div className="admin-form-grid">
                  <label>
                    <span>Product Name *</span>
                    <input
                      required
                      placeholder="e.g. Oxford Cotton Casual Shirt"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (editingId === "new") setSlug(toSlug(e.target.value));
                      }}
                    />
                  </label>
                  <label>
                    <span>Store Visibility</span>
                    <select value={status} onChange={(e) => setStatus(e.target.value as "draft" | "active" | "archived")}>
                      <option value="active">Live on Store (Visible to shoppers)</option>
                      <option value="draft">Hidden Draft (Staff only)</option>
                      <option value="archived">Archived</option>
                    </select>
                  </label>
                  <label>
                    <span>Brand *</span>
                    <select value={brandId} onChange={(e) => setBrandId(e.target.value)}>
                      {brands.map((brand) => (
                        <option key={brand.id} value={brand.id}>
                          {brand.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Category *</span>
                    <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {cat.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    <span>Original Price / MRP (₹) *</span>
                    <input type="number" min={1} required value={mrpInr} onChange={(e) => setMrpInr(e.target.value)} />
                  </label>
                  <label>
                    <span>Selling Price (₹) *</span>
                    <input type="number" min={1} required value={priceInr} onChange={(e) => setPriceInr(e.target.value)} />
                  </label>
                  <label>
                    <span>Primary Color</span>
                    <input placeholder="e.g. Midnight Navy" value={color} onChange={(e) => setColor(e.target.value)} />
                  </label>
                  <label>
                    <span>Fabric / Material</span>
                    <input placeholder="e.g. 100% Combed Cotton" value={fabric} onChange={(e) => setFabric(e.target.value)} />
                  </label>
                  <label>
                    <span>Fit Style</span>
                    <input placeholder="e.g. Regular Fit" value={fit} onChange={(e) => setFit(e.target.value)} />
                  </label>
                  <label>
                    <span>Tax / GST Rate (%)</span>
                    <input type="number" min={0} max={28} step="0.5" value={gstRate} onChange={(e) => setGstRate(e.target.value)} />
                  </label>
                  <label className="sm:col-span-2">
                    <span>Product Description</span>
                    <textarea
                      rows={3}
                      placeholder="Short plain description shoppers see on the product page..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </label>
                </div>

                <details className="admin-advanced-box">
                  <summary>Web Link &amp; Search Tags (Optional)</summary>
                  <div className="admin-form-grid pt-3">
                    <label>
                      <span>Product Web Link (Auto-filled if blank)</span>
                      <input
                        placeholder="auto-generated-from-name"
                        value={slug}
                        onChange={(e) => setSlug(e.target.value ? toSlug(e.target.value) : "")}
                      />
                    </label>
                    <label>
                      <span>Search Keywords (comma separated)</span>
                      <input placeholder="new-arrival, summer" value={tagsText} onChange={(e) => setTagsText(e.target.value)} />
                    </label>
                  </div>
                </details>

                {editingId === "new" && (
                  <>
                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h4 className="text-sm font-semibold text-[#111827]">Initial Sizes &amp; Stock *</h4>
                          <p className="text-xs text-[#282B4A]/70">
                            Click sizes to include them right away. Storefront hides products with no sizes.
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {PRESET_SIZES.map((sizeOption) => {
                          const selected = sizeOption in draftSizeQuantities;
                          return (
                            <button
                              key={sizeOption}
                              type="button"
                              aria-pressed={selected}
                              onClick={() => toggleDraftSize(sizeOption)}
                              className={`min-h-[34px] rounded-full border px-3 text-xs font-semibold transition-colors ${
                                selected
                                  ? "border-[#282B4A] bg-[#282B4A] text-white"
                                  : "border-slate-300 bg-white text-[#282B4A] hover:border-[#282B4A]"
                              }`}
                            >
                              {sizeOption}
                            </button>
                          );
                        })}
                      </div>
                      {Object.keys(draftSizeQuantities).length > 0 && (
                        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                          {Object.entries(draftSizeQuantities).map(([sizeLabel, qty]) => (
                            <label
                              key={sizeLabel}
                              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#111827]"
                            >
                              <span>{sizeLabel} Qty</span>
                              <input
                                type="number"
                                min={0}
                                max={100000}
                                value={qty}
                                onChange={(e) => {
                                  const next = Math.max(0, Math.round(Number(e.target.value) || 0));
                                  setDraftSizeQuantities((prev) => ({ ...prev, [sizeLabel]: next }));
                                }}
                                className="w-16 rounded border border-slate-300 px-1.5 py-0.5 text-right text-xs font-medium"
                              />
                            </label>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h4 className="text-sm font-semibold text-[#111827]">Product Photos (Optional)</h4>
                          <p className="text-xs text-[#282B4A]/70">
                            Pick studio photos from your computer now. Photo #1 is shown first in the store.
                          </p>
                        </div>
                        <label className="admin-upload-btn">
                          <ImagePlus size={16} aria-hidden="true" />
                          <span>Choose Photos</span>
                          <input
                            type="file"
                            multiple
                            accept="image/jpeg,image/png,image/webp"
                            disabled={busy}
                            onChange={(e) => {
                              stageDraftPhotos(e.target.files);
                              e.target.value = "";
                            }}
                          />
                        </label>
                      </div>
                      {draftPhotos.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-3">
                          {draftPhotos.map((photo, idx) => (
                            <div key={photo.id} className="relative h-24 w-24 overflow-hidden rounded-xl border border-slate-200 bg-white">
                              <Image
                                src={photo.previewUrl}
                                alt={`Selected preview ${idx + 1}`}
                                fill
                                unoptimized
                                sizes="96px"
                                className="object-cover"
                              />
                              <span className="absolute left-1 top-1 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                                {idx === 0 ? "Main" : `#${idx + 1}`}
                              </span>
                              <button
                                type="button"
                                aria-label={`Remove ${photo.file.name}`}
                                onClick={() => removeDraftPhoto(photo.id)}
                                className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-white/90 text-slate-900 shadow"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button type="submit" className="admin-primary-btn" disabled={busy || !brands.length || !categories.length}>
                    <Check size={16} aria-hidden="true" />
                    <span>
                      {busy
                        ? editingId === "new"
                          ? "Creating Product..."
                          : "Saving..."
                        : editingId === "new"
                          ? "Create Product"
                          : "Save Product Details"}
                    </span>
                  </button>
                </div>
              </form>

              {editingProduct && (
                <>
                  <section className="admin-subpanel">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h4>Product Photos</h4>
                        <p className="text-xs text-[#282B4A]/70">
                          Upload JPG, PNG, or WebP from your computer. Photo #1 is shown first on the store grid.
                        </p>
                      </div>
                      <label className="admin-upload-btn">
                        <ImagePlus size={16} aria-hidden="true" />
                        <span>{uploadingImage ? "Uploading..." : "Upload Photos"}</span>
                        <input
                          type="file"
                          multiple
                          accept="image/jpeg,image/png,image/webp"
                          disabled={uploadingImage}
                          onChange={(e) => void uploadLocalProductImages(editingProduct.id, e.target.files)}
                        />
                      </label>
                    </div>
                    <div className="admin-media-strip">
                      {editingImages.map((img, idx) => (
                        <div key={img.id} className="admin-media-tile">
                          <div className="admin-media-preview bg-slate-50">
                            <Image src={img.url} alt={img.alt_text ?? editingProduct.name} fill sizes="140px" className="object-cover" />
                            <span className="admin-media-pos">{idx === 0 ? "Main Photo" : idx === 1 ? "2nd Photo" : `#${idx + 1}`}</span>
                          </div>
                          <div className="admin-media-actions">
                            <button
                              type="button"
                              aria-label="Move photo earlier"
                              disabled={idx === 0 || busy}
                              onClick={() => void swapImageOrder(img, editingImages[idx - 1])}
                            >
                              <ArrowUp size={13} />
                            </button>
                            <button
                              type="button"
                              aria-label="Move photo later"
                              disabled={idx === editingImages.length - 1 || busy}
                              onClick={() => void swapImageOrder(img, editingImages[idx + 1])}
                            >
                              <ArrowDown size={13} />
                            </button>
                            <button
                              type="button"
                              aria-label="Remove photo"
                              disabled={busy}
                              onClick={() => void removeProductImage(img.id)}
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>
                      ))}
                      {!editingImages.length && (
                        <p className="text-xs text-[#282B4A]/65">No photos attached yet. Click &ldquo;Upload Photos&rdquo; above.</p>
                      )}
                    </div>
                  </section>

                  <section className="admin-subpanel">
                    <div className="flex items-center gap-2">
                      <Layers size={16} aria-hidden="true" />
                      <h4>Sizes &amp; Stock Quantity</h4>
                    </div>
                    <p className="text-xs text-[#282B4A]/70">
                      Update the number in &ldquo;Total Units&rdquo; and click Save whenever new stock arrives in store.
                    </p>
                    <div className="overflow-x-auto">
                      <table className="admin-table">
                        <thead>
                          <tr>
                            <th>Item Code</th>
                            <th>Size</th>
                            <th>Color</th>
                            <th>Ready to Sell</th>
                            <th>Total Units</th>
                            <th>Show Size</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {editingVariants.map((variant) => (
                            <tr key={variant.id}>
                              <td><code>{variant.sku}</code></td>
                              <td><strong>{variant.size}</strong></td>
                              <td>{variant.color ?? "—"}</td>
                              <td>{Math.max(0, variant.stock_qty - variant.reserved_qty)}</td>
                              <td>
                                <input
                                  type="number"
                                  className="w-20 rounded border px-2 py-1"
                                  min={variant.reserved_qty}
                                  value={variant.stock_qty}
                                  onChange={(e) => {
                                    const nextQty = Number(e.target.value);
                                    setVariants((rows) =>
                                      rows.map((r) =>
                                        r.id === variant.id ? { ...r, stock_qty: Number.isSafeInteger(nextQty) ? nextQty : r.stock_qty } : r,
                                      ),
                                    );
                                  }}
                                />
                              </td>
                              <td>
                                <input
                                  type="checkbox"
                                  checked={variant.is_active}
                                  onChange={(e) => {
                                    const checked = e.target.checked;
                                    setVariants((rows) => rows.map((r) => (r.id === variant.id ? { ...r, is_active: checked } : r)));
                                  }}
                                />
                              </td>
                              <td>
                                <button type="button" className="admin-mini-save" disabled={busy} onClick={() => void saveVariantStock(variant)}>
                                  Save
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="admin-add-variant-row">
                      <input placeholder="Size (e.g. L)" value={newVariantSize} onChange={(e) => setNewVariantSize(e.target.value)} />
                      <input placeholder="Item Code (SKU)" value={newVariantSku} onChange={(e) => setNewVariantSku(e.target.value)} />
                      <input placeholder="Color" value={newVariantColor} onChange={(e) => setNewVariantColor(e.target.value)} />
                      <input type="number" min={0} placeholder="Qty" value={newVariantStock} onChange={(e) => setNewVariantStock(e.target.value)} />
                      <button type="button" className="admin-primary-btn !min-h-10" disabled={busy} onClick={() => void addNewVariant(editingProduct.id)}>
                        <Plus size={14} aria-hidden="true" />
                        <span>Add Size</span>
                      </button>
                    </div>
                  </section>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
