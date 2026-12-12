import type { GarmentKind, RailGarment } from "@/components/ui/product-rail-gallery";

export type RailSourceProduct = {
  id: string;
  name: string;
  slug: string;
  price_paise: number;
  fabric?: string | null;
  fit?: string | null;
  color?: string | null;
  categoryName?: string | null;
};

type OriginalRailTemplate = Omit<RailGarment, "tag"> & {
  slug: string;
  defaultPricePaise: number;
};

export const ORIGINAL_RAIL_TEMPLATES: OriginalRailTemplate[] = [
  {
    id: "heavyweight-tee-bone",
    slug: "heavyweight-tee-bone",
    name: "Heavyweight Tee · Bone",
    kind: "tee",
    color: "#EFEBE2",
    defaultPricePaise: 149900,
    href: "/products/heavyweight-tee-bone",
    description: "240 gsm organic combed cotton tee with subtle tonal chest embroidery and structured crew collar.",
    details: ["240 gsm organic cotton", "Regular Fit", "Bone"],
    image: "/images/rail/heavyweight-tee-bone-front.webp",
    backImage: "/images/rail/heavyweight-tee-bone-back.webp",
    sideImage: "/images/rail/heavyweight-tee-bone-side.webp",
  },
  {
    id: "graphic-tee-ccgather",
    slug: "graphic-tee-ccgather",
    name: "Graphic Tee · CCgather",
    kind: "tee",
    color: "#101214",
    defaultPricePaise: 159900,
    href: "/products/graphic-tee-ccgather",
    description: "Deep matte black tee featuring crisp CCgather wordmark screen print across the chest and back.",
    details: ["240 gsm combed cotton", "Regular Fit", "Obsidian Black"],
    image: "/images/rail/graphic-tee-ccgather-front.webp",
    backImage: "/images/rail/graphic-tee-ccgather-back.webp",
    sideImage: "/images/rail/graphic-tee-ccgather-side.webp",
  },
  {
    id: "oxford-shirt-sky",
    slug: "oxford-shirt-sky",
    name: "Oxford Shirt · Sky",
    kind: "shirt",
    color: "#A3D3EB",
    defaultPricePaise: 244900,
    href: "/products/oxford-shirt-sky",
    description: "Pale sky button-down Oxford shirt with chest pocket, barrel cuffs, and tonal pocket embroidery.",
    details: ["100% Oxford Cotton", "Tailored Fit", "Sky Blue"],
    image: "/images/rail/oxford-shirt-sky-front.webp",
    backImage: "/images/rail/oxford-shirt-sky-back.webp",
    sideImage: "/images/rail/oxford-shirt-sky-side.webp",
  },
  {
    id: "knit-cardigan-olive",
    slug: "knit-cardigan-olive",
    name: "Knit Cardigan · Olive",
    kind: "knit",
    color: "#758151",
    defaultPricePaise: 299900,
    href: "/products/knit-cardigan-olive",
    description: "Chunky olive lambswool V-neck cardigan finished with horn-tone wooden buttons and ribbed cuffs.",
    details: ["100% Lambswool Knit", "Relaxed Fit", "Olive"],
    image: "/images/rail/knit-cardigan-olive-front.webp",
    backImage: "/images/rail/knit-cardigan-olive-back.webp",
    sideImage: "/images/rail/knit-cardigan-olive-side.webp",
  },
  {
    id: "hoodie-maestiq-heather",
    slug: "hoodie-maestiq-heather",
    name: "Hoodie · Maestiq",
    kind: "hoodie",
    color: "#A0A5AB",
    defaultPricePaise: 279900,
    href: "/products/hoodie-maestiq-heather",
    description: "Heavyweight heather grey fleece hoodie with Maestiq wordmark across the chest and front kangaroo pocket.",
    details: ["400 gsm Brushed Fleece", "Relaxed Fit", "Heather Grey"],
    image: "/images/rail/hoodie-maestiq-heather-front.webp",
    backImage: "/images/rail/hoodie-maestiq-heather-back.webp",
    sideImage: "/images/rail/hoodie-maestiq-heather-side.webp",
  },
  {
    id: "crewneck-sweatshirt-lilac",
    slug: "crewneck-sweatshirt-lilac",
    name: "Crewneck Sweatshirt · Lilac",
    kind: "knit",
    color: "#CCB2E0",
    defaultPricePaise: 239900,
    href: "/products/crewneck-sweatshirt-lilac",
    description: "Muted lilac fleece crewneck sweatshirt with raised puff chest artwork and structured ribbed trims.",
    details: ["400 gsm Fleece", "Relaxed Fit", "Lilac"],
    image: "/images/rail/crewneck-sweatshirt-lilac-front.webp",
    backImage: "/images/rail/crewneck-sweatshirt-lilac-back.webp",
    sideImage: "/images/rail/crewneck-sweatshirt-lilac-side.webp",
  },
  {
    id: "pique-polo-forest",
    slug: "pique-polo-forest",
    name: "Piqué Polo · Forest",
    kind: "tee",
    color: "#185B37",
    defaultPricePaise: 199900,
    href: "/products/pique-polo-forest",
    description: "Forest green cotton piqué polo featuring a two-button placket and cream chest embroidery.",
    details: ["Cotton Piqué", "Regular Fit", "Forest Green"],
    image: "/images/rail/pique-polo-forest-front.webp",
    backImage: "/images/rail/pique-polo-forest-back.webp",
    sideImage: "/images/rail/pique-polo-forest-side.webp",
  },
  {
    id: "henley-brick",
    slug: "henley-brick",
    name: "Henley · Brick",
    kind: "knit",
    color: "#B05139",
    defaultPricePaise: 179900,
    href: "/products/henley-brick",
    description: "Dusty brick long-sleeve slub cotton henley with a clean three-button placket.",
    details: ["Slub Combed Cotton", "Regular Fit", "Dusty Brick"],
    image: "/images/rail/henley-brick-front.webp",
    backImage: "/images/rail/henley-brick-back.webp",
    sideImage: "/images/rail/henley-brick-side.webp",
  },
  {
    id: "breton-long-sleeve",
    slug: "breton-long-sleeve",
    name: "Breton Long Sleeve",
    kind: "knit",
    color: "#E4DFD3",
    defaultPricePaise: 189900,
    href: "/products/breton-long-sleeve",
    description: "Classic ink-and-bone horizontal Breton striped long sleeve with a crisp boat neckline.",
    details: ["220 gsm Stripe Jersey", "Regular Fit", "Ink & Bone Stripe"],
    image: "/images/rail/breton-long-sleeve-front.webp",
    backImage: "/images/rail/breton-long-sleeve-back.webp",
    sideImage: "/images/rail/breton-long-sleeve-side.webp",
  },
  {
    id: "oversized-tee-ccgather-ochre",
    slug: "oversized-tee-ccgather-ochre",
    name: "Oversized Tee · CCgather",
    kind: "tee",
    color: "#DE9C31",
    defaultPricePaise: 169900,
    href: "/products/oversized-tee-ccgather-ochre",
    description: "Boxy ochre drop-shoulder tee featuring a minimal chest mark and bold graphic print across the back.",
    details: ["240 gsm Heavy Jersey", "Oversized Fit", "Ochre"],
    image: "/images/rail/oversized-tee-ccgather-ochre-front.webp",
    backImage: "/images/rail/oversized-tee-ccgather-ochre-back.webp",
    sideImage: "/images/rail/oversized-tee-ccgather-ochre-side.webp",
  },
];

const COLOR_HEX_MAP: Array<[RegExp, string]> = [
  [/bone|ivory|ecru|cream|off[-\s]?white|white/i, "#EFEBE2"],
  [/black|obsidian|onyx|jet/i, "#18191D"],
  [/charcoal|graphite|slate|ash|grey|gray|heather/i, "#9EA3A9"],
  [/sky|ice|powder|light blue/i, "#9BCBE4"],
  [/navy|indigo|midnight|cobalt/i, "#25344E"],
  [/olive|sage|khaki|moss/i, "#728050"],
  [/forest|emerald|pine|green/i, "#1A5B37"],
  [/burgundy|maroon|wine|oxblood|crimson/i, "#6D001A"],
  [/brick|rust|terracotta|copper/i, "#B0523B"],
  [/lilac|lavender|plum/i, "#CBB2DC"],
  [/ochre|mustard|amber|camel|sand|beige|tan/i, "#D99C37"],
];

export function inferGarmentKind(name: string, categoryName?: string | null): GarmentKind {
  const hay = `${name} ${categoryName ?? ""}`.toLowerCase();
  if (/hoodie/.test(hay)) return "hoodie";
  if (/coat|trench|overcoat|blazer/.test(hay)) return "coat";
  if (/jacket|overshirt|windcheater/.test(hay)) return "jacket";
  if (/knit|sweater|sweatshirt|cardigan|pullover|henley/.test(hay)) return "knit";
  if (/shirt|oxford|mandarin|linen shirt|polo/.test(hay)) return /polo|tee|t-shirt|dry/.test(hay) ? "tee" : "shirt";
  if (/tee|t-shirt|polo/.test(hay)) return "tee";
  return "shirt";
}

export function resolveGarmentHex(colorText: string | null | undefined, fallbackHex: string): string {
  if (!colorText) return fallbackHex;
  for (const [pattern, hex] of COLOR_HEX_MAP) {
    if (pattern.test(colorText)) return hex;
  }
  return fallbackHex;
}

export function buildVekaraRailGarments(products: RailSourceProduct[]): RailGarment[] {
  const bySlug = new Map(products.map((product) => [product.slug, product]));

  return ORIGINAL_RAIL_TEMPLATES.map((template) => {
    const dbProduct = bySlug.get(template.slug);
    const details = dbProduct
      ? [dbProduct.fabric, dbProduct.fit, dbProduct.color].filter((v): v is string => Boolean(v && v.trim()))
      : template.details;

    return {
      id: dbProduct?.id ?? template.id,
      name: dbProduct?.name ?? template.name,
      kind: template.kind,
      color: resolveGarmentHex(dbProduct?.color, template.color ?? "#282B4A"),
      href: `/products/${dbProduct?.slug ?? template.slug}`,
      description: template.description,
      details: details && details.length > 0 ? details : template.details,
      image: template.image,
      backImage: template.backImage,
      sideImage: template.sideImage,
    };
  });
}
