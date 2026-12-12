export interface SearchShortcut {
  id: string;
  label: string;
  description: string;
  href: string;
  kind: "Category" | "Tool" | "Account" | "Support";
  keywords: readonly string[];
}

export const STATIC_STORE_SHORTCUTS: readonly SearchShortcut[] = [
  {
    id: "cat-shirt",
    label: "Shirts Collection",
    description: "Oxford, linen, formal & casual shirting",
    href: "/category/shirts",
    kind: "Category",
    keywords: ["shirt", "shirts", "oxford", "linen", "formal shirt", "casual shirt", "button down"],
  },
  {
    id: "cat-pant",
    label: "Pants & Trousers",
    description: "Denim jeans, tailored trousers & chinos",
    href: "/category/pants",
    kind: "Category",
    keywords: ["pant", "pants", "trouser", "trousers", "jeans", "denim", "chino", "chinos", "bottom"],
  },
  {
    id: "cat-tshirt",
    label: "T-Shirts & Polos",
    description: "Heavyweight tees, piqué polos & crewnecks",
    href: "/category/t-shirts",
    kind: "Category",
    keywords: ["tshirt", "t-shirt", "t-shirts", "tee", "tees", "polo", "polos", "henley", "crewneck"],
  },
  {
    id: "cat-cotton-pants",
    label: "Cotton Pants",
    description: "Breathable cotton chinos & casual trousers",
    href: "/category/cotton-pants",
    kind: "Category",
    keywords: ["cotton", "cotton pant", "cotton pants", "chino", "chinos", "khaki", "linen pant"],
  },
  {
    id: "cat-all",
    label: "All Categories",
    description: "Browse the complete Vekara catalog",
    href: "/shop",
    kind: "Category",
    keywords: ["shop", "all", "catalog", "catalogue", "collection", "new arrivals", "featured"],
  },
  {
    id: "tool-size-finder",
    label: "Vekara Size Analyser",
    description: "Find your exact chest, waist & fit measurement",
    href: "/size-finder",
    kind: "Tool",
    keywords: ["size", "size chart", "size analyser", "sizing", "fit", "measurement", "chest", "waist"],
  },
  {
    id: "acct-orders",
    label: "Track & View Orders",
    description: "Check order status, tracking & GST invoices",
    href: "/orders",
    kind: "Account",
    keywords: ["order", "orders", "track", "tracking", "status", "delivery", "invoice"],
  },
  {
    id: "acct-wishlist",
    label: "Saved Wishlist",
    description: "View your saved menswear pieces",
    href: "/wishlist",
    kind: "Account",
    keywords: ["wishlist", "saved", "favourite", "favorites", "heart"],
  },
  {
    id: "acct-login",
    label: "Customer Login & Account",
    description: "Sign in via email OTP, password or magic link",
    href: "/login",
    kind: "Account",
    keywords: ["login", "sign in", "account", "register", "profile", "otp"],
  },
  {
    id: "support-contact",
    label: "Showroom Contact & Map",
    description: "RM Towers, Udumalpet · +91 92065 00930",
    href: "/contact",
    kind: "Support",
    keywords: ["contact", "showroom", "udumalpet", "address", "phone", "whatsapp", "email", "store", "location", "map"],
  },
  {
    id: "support-returns",
    label: "Return & Exchange Policy",
    description: "Easy returns and size exchange details",
    href: "/policies/returns",
    kind: "Support",
    keywords: ["return", "returns", "exchange", "refund", "policy"],
  },
];

export interface SearchCategoryInput {
  id: string;
  name: string;
  slug: string;
}

export function findMatchingStoreShortcuts(
  query: string,
  dynamicCategories: readonly SearchCategoryInput[] = [],
  maxResults = 4,
): SearchShortcut[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized || maxResults <= 0) return [];

  const tokens = normalized.split(/\s+/).filter(Boolean);
  const scored: Array<{ shortcut: SearchShortcut; score: number }> = [];
  const seenHrefs = new Set<string>();

  for (const shortcut of STATIC_STORE_SHORTCUTS) {
    let score = 0;
    const labelLower = shortcut.label.toLowerCase();
    if (labelLower === normalized) score += 100;
    else if (labelLower.startsWith(normalized)) score += 60;
    else if (labelLower.includes(normalized)) score += 40;

    for (const kw of shortcut.keywords) {
      if (kw === normalized) score += 80;
      else if (kw.startsWith(normalized)) score += 45;
      else if (kw.includes(normalized) || normalized.includes(kw)) score += 25;
      else if (tokens.length > 1 && tokens.every((t) => kw.includes(t) || labelLower.includes(t))) score += 20;
    }

    if (score > 0 && !seenHrefs.has(shortcut.href)) {
      seenHrefs.add(shortcut.href);
      scored.push({ shortcut, score });
    }
  }

  for (const cat of dynamicCategories) {
    const href = `/category/${cat.slug}`;
    if (seenHrefs.has(href)) continue;
    const nameLower = cat.name.toLowerCase();
    const slugLower = cat.slug.toLowerCase();
    if (nameLower.includes(normalized) || slugLower.includes(normalized)) {
      seenHrefs.add(href);
      scored.push({
        shortcut: {
          id: `dyn-${cat.id}`,
          label: cat.name,
          description: `Browse ${cat.name} category`,
          href,
          kind: "Category",
          keywords: [nameLower, slugLower],
        },
        score: nameLower.startsWith(normalized) ? 55 : 30,
      });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, maxResults).map((entry) => entry.shortcut);
}
