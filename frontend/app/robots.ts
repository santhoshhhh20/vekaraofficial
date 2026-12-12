import type { MetadataRoute } from "next";
import { isStagingDemo } from "@/lib/demo-mode";
export default function robots(): MetadataRoute.Robots {
  if (isStagingDemo(process.env.VERCEL, process.env.VEKARA_DEMO_MODE)) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://vekara.in";
  return { rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/checkout"] }, sitemap: `${baseUrl}/sitemap.xml` };
}
