export const PRIMARY_NAV_LINKS = [
  { slug: "shirts", label: "Shirt", href: "/category/shirts" },
  { slug: "pants", label: "Pant", href: "/category/pants" },
  { slug: "t-shirts", label: "T-Shirt", href: "/category/t-shirts" },
  { slug: "cotton-pants", label: "Cotton Pants", href: "/category/cotton-pants" },
] as const;

export const PANTS_CATEGORY_SLUGS = [
  "cotton-pants",
  "casual-pants",
  "formal-pants",
  "linen-pants",
  "track-pants",
  "jeans",
  "cargos",
  "joggers",
] as const;

export const CATEGORY_GROUPS = [
  { slug: "apparel", label: "Apparel" },
  { slug: "dry-fit", label: "Dry Fit" },
  { slug: "footwear", label: "Footwear" },
  { slug: "accessories", label: "Accessories" },
] as const;

export const BRAND_VALUES = ["Power", "Practicality", "Ambition", "Success", "Inspiration", "Discipline"] as const;
