export function buildSafeSlug(name: string, explicitSlug?: string): string {
  const source = (explicitSlug ?? "").trim() || name.trim();
  const normalized = source
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 72)
    .replace(/-+$/g, "");
  return normalized || "item";
}

export function pickUniqueValue(base: string, existingValues: Iterable<string>, separator = "-"): string {
  const taken = new Set(Array.from(existingValues, (v) => v.trim().toLowerCase()).filter(Boolean));
  const cleanBase = base.trim();
  if (!taken.has(cleanBase.toLowerCase())) {
    return cleanBase;
  }
  for (let suffix = 2; suffix < 500; suffix += 1) {
    const candidate = `${cleanBase}${separator}${suffix}`;
    if (!taken.has(candidate.toLowerCase())) {
      return candidate;
    }
  }
  return `${cleanBase}${separator}${Date.now().toString(36).slice(-4)}`;
}

export function buildDefaultVariantSku(slug: string, size: string, existingSkus: Iterable<string> = []): string {
  const slugPrefix =
    slug
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 14) || "ITEM";
  const sizeToken =
    size
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "")
      .slice(0, 8) || "STD";
  return pickUniqueValue(`${slugPrefix}-${sizeToken}`, existingSkus, "-");
}

function readErrorField(err: unknown, key: string): string | undefined {
  if (!err || typeof err !== "object" || !(key in err)) return undefined;
  const val = (err as Record<string, unknown>)[key];
  return typeof val === "string" ? val : undefined;
}

export function formatAdminSaveError(error: unknown, fallback = "Could not save changes. Please verify your inputs and try again."): string {
  if (!error) return fallback;
  const code = readErrorField(error, "code");
  const rawMessage = error instanceof Error ? error.message : readErrorField(error, "message") ?? "";
  const details = readErrorField(error, "details") ?? "";
  const combined = `${rawMessage} ${details}`.toLowerCase();

  if (code === "23505" || combined.includes("duplicate key")) {
    if (combined.includes("products_slug_key") || combined.includes("(slug)")) {
      return "A product or item with this web link (slug) already exists. Change the product name or web link and try again.";
    }
    if (combined.includes("sku")) {
      return "That Item Code (SKU) is already assigned to another size. Use a unique Item Code.";
    }
    if (combined.includes("coupons_code_key") || combined.includes("(code)")) {
      return "That coupon code already exists. Please use a different coupon code.";
    }
    return "This record already exists. Please adjust duplicate fields and try again.";
  }

  if (code === "23503" || combined.includes("foreign key")) {
    return "Selected Brand or Category is no longer available. Please refresh and choose an active option.";
  }

  if (code === "22P02") {
    return "One of the entered values is invalid. Please check prices, numbers, and selections.";
  }

  if (code === "UNAUTHORIZED" || code === "FORBIDDEN" || combined.includes("sign in") || combined.includes("unauthorized")) {
    return "Your admin session expired. Please sign in again on /admin/login.";
  }

  if (rawMessage && !rawMessage.startsWith("{") && rawMessage.length <= 220) {
    return rawMessage;
  }

  return fallback;
}
