import { describe, expect, it } from "vitest";
import {
  extractClientIp,
  hasTrustedOriginHeader,
  isAllowedRequestOrigin,
  parseAllowedOrigins,
  requiresTrustedOriginHeader,
  resolveCanonicalRequestUrl,
} from "@/lib/security/proxy-headers";

describe("load balancer trusted proxy headers & canonical origins", () => {
  it("requires the origin secret only for the separate production origin", () => {
    expect(requiresTrustedOriginHeader("production")).toBe(true);
    expect(requiresTrustedOriginHeader("production", "cloudflare-workers")).toBe(false);
    expect(requiresTrustedOriginHeader("production", "render")).toBe(false);
    expect(requiresTrustedOriginHeader("production", undefined, "1")).toBe(false);
    expect(requiresTrustedOriginHeader("development")).toBe(false);
  });

  it("extracts real IP securely based on trustForwarded mode", () => {
    const headers = new Headers({
      "cf-connecting-ip": "203.0.113.9",
      "x-real-ip": "198.51.100.14",
      "x-forwarded-for": "192.0.2.44, 10.0.0.1",
      "x-vekara-origin-secret": "test-edge-secret",
    });

    expect(extractClientIp(headers, false)).toBe("unknown");

    // When behind a trusted LB/CDN, cf-connecting-ip -> x-real-ip -> first x-forwarded-for hop
    expect(extractClientIp(headers, true, "test-edge-secret")).toBe("203.0.113.9");
    expect(extractClientIp(headers, true, "wrong-secret")).toBe("unknown");
    expect(extractClientIp(new Headers({ "x-forwarded-for": "192.0.2.44, 10.0.0.1" }), false, undefined, true)).toBe("192.0.2.44");
    expect(extractClientIp(new Headers({ "x-forwarded-for": "invalid" }), false, undefined, true)).toBe("unknown");
    expect(hasTrustedOriginHeader(headers, "test-edge-secret")).toBe(true);
    expect(hasTrustedOriginHeader(headers, "wrong-secret")).toBe(false);
    expect(hasTrustedOriginHeader(headers)).toBe(false);

    const xffOnly = new Headers({ "x-vekara-origin-secret": "test-edge-secret", "x-forwarded-for": "2401:4900:1c20::1, 10.0.0.5" });
    expect(extractClientIp(xffOnly, true, "test-edge-secret")).toBe("2401:4900:1c20::1");

    const spoofed = new Headers({ "x-vekara-origin-secret": "test-edge-secret", "x-forwarded-for": "127.0.0.1 evil-header" });
    expect(extractClientIp(spoofed, true, "test-edge-secret")).toBe("unknown");
  });

  it("allows primary and configured additional canonical origins", () => {
    const origins = parseAllowedOrigins("https://vekara.in/shop", "https://www.vekara.in, https://cdn.vekara.in");
    expect(origins).toEqual(["https://vekara.in", "https://www.vekara.in", "https://cdn.vekara.in"]);

    expect(isAllowedRequestOrigin("https://vekara.in", "https://vekara.in", "https://www.vekara.in")).toBe(true);
    expect(isAllowedRequestOrigin("https://www.vekara.in", "https://vekara.in", "https://www.vekara.in")).toBe(true);
    expect(isAllowedRequestOrigin("https://evil.example", "https://vekara.in", "https://www.vekara.in")).toBe(false);
    expect(isAllowedRequestOrigin(null, "https://vekara.in")).toBe(false);
  });

  it("reconstructs external HTTPS URL behind TLS-terminating load balancer for redirects", () => {
    const url = resolveCanonicalRequestUrl(
      "http://127.0.0.1:3001/admin",
      new Headers({
        "x-forwarded-proto": "https",
        "x-forwarded-host": "vekara.in",
      }),
    );
    expect(url.toString()).toBe("https://vekara.in/admin");
  });
});
