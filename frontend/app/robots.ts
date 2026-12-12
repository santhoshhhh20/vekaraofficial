import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  if (process.env.VERCEL === "1") {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://vekara.in";
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/checkout"] }, sitemap: `${baseUrl}/sitemap.xml` };
}
