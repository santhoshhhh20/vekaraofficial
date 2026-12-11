export type BrandTestimonial = {
  name: string;
  handle: string;
  review: string;
  avatar?: string;
};

export const VEKARA_TEST_TESTIMONIALS: BrandTestimonial[] = [
  {
    name: "Karthikeyan Subramanian",
    handle: "Coimbatore · Verified Buyer",
    review:
      "Picked up two Oxford shirts and cotton pants from Vekara. The collar structure stays crisp all day even in the humid weather.",
  },
  {
    name: "Praveenraj Natarajan",
    handle: "Udumalpet · Showroom Customer",
    review:
      "The staff at the Vekara Udumalpet store helped me compare three fits side by side. Easily the most reliable menswear spot in town.",
  },
  {
    name: "Senthilnathan Murugan",
    handle: "Chennai · Verified Buyer",
    review:
      "Ordered the Olive Knit Cardigan and Sky Oxford Shirt from Vekara online. Delivered in two days with zero creases and accurate size-chart fit.",
  },
  {
    name: "Vigneshwaran Selvam",
    handle: "Pollachi · Regular Shopper",
    review:
      "Vekara cotton trousers have honest fabric weight. No transparent weave or loose stitching—feels tailored right off the rack.",
  },
  {
    name: "Aravindhan Balaji",
    handle: "Madurai · Verified Buyer",
    review:
      "The 240 gsm Bone heavyweight tee from Vekara holds its shape after multiple washes. Rare to find multibrand menswear curated this thoughtfully.",
  },
  {
    name: "Dinesh Kumaravel",
    handle: "Tiruppur · Textile Professional",
    review:
      "Being from Tiruppur I pay close attention to GSM and seams. Vekara's combed cotton tees and polos pass every quality check cleanly.",
  },
  {
    name: "Harishankar Venkat",
    handle: "Salem · Verified Buyer",
    review:
      "Used the Vekara Size Analyser once before ordering three formal pants. Every pair nailed the waist and taper length on the first try.",
  },
  {
    name: "Sathishkumar Palani",
    handle: "Erode · Verified Buyer",
    review:
      "Clean stitching, breathable cotton blends, and straightforward checkout. Vekara has become my go-to store for office and weekend wear.",
  },
  {
    name: "Saravanan Duraisamy",
    handle: "Trichy · Verified Buyer",
    review:
      "Bought Vekara's Piqué Polo and Casual Pants combo for travel. Comfortable for long drives yet sharp enough for client meetings.",
  },
  {
    name: "Naveenkumar Periyasamy",
    handle: "Karur · Verified Buyer",
    review:
      "Vekara's packaging, fabric hand-feel, and color accuracy matched the photos 100%. Quick WhatsApp sizing response made ordering effortless.",
  },
  {
    name: "Thamaraiselvan Raj",
    handle: "Thanjavur · Verified Buyer",
    review:
      "The Overshirt Jacket and Henley from Vekara pair well over anything. Solid buttons, soft lining, and fair pricing for the quality.",
  },
  {
    name: "Gokulakrishnan K",
    handle: "Hosur · Verified Buyer",
    review:
      "Smooth online payment experience and genuine multibrand labels. Vekara delivers boutique tailoring quality straight to your doorstep.",
  },
];

export function distributeTestimonialsIntoColumns(
  items: BrandTestimonial[],
  columnCount: number,
): BrandTestimonial[][] {
  const safeCount = Math.max(1, columnCount);
  const columns: BrandTestimonial[][] = Array.from({ length: safeCount }, () => []);
  items.forEach((item, index) => {
    columns[index % safeCount]?.push(item);
  });
  return columns.map((col, idx) => (col.length > 0 ? col : [items[idx % items.length]!]).filter(Boolean));
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "VK";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[parts.length - 1]![0] ?? ""}`.toUpperCase();
}
