import path from "node:path";
import type { NextConfig } from "next";

const securityHeaders = [
  { key: "Content-Security-Policy", value: `default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self' https://*.cashfree.com; script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://*.cashfree.com; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https:; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://*.cashfree.com; frame-src 'self' https://*.cashfree.com; upgrade-insecure-requests` },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(self \"https://*.cashfree.com\")" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  ...(process.env.VEKARA_DEPLOYMENT_TARGET === "render" ? { experimental: { cpus: 2 } } : {}),
  ...(process.env.NEXT_OUTPUT_STANDALONE === "true" ? { output: "standalone" as const } : {}),
  ...(process.env.REDIS_URL || process.env.NEXT_OUTPUT_STANDALONE === "true"
    ? {
        cacheHandler: path.resolve(process.cwd(), "lib/cache/redis-cache-handler.cjs"),
        cacheMaxMemorySize: 0,
      }
    : {}),
  images: { unoptimized: true, formats: ["image/avif", "image/webp"], remotePatterns: [{ protocol: "https", hostname: "**.supabase.co", pathname: "/storage/v1/object/public/**" }, { protocol: "https", hostname: "lh3.googleusercontent.com" }] },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};
export default nextConfig;
