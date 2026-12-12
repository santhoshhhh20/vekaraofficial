import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { buildKnowledgeDocument, extractSearchQueries } from "@/modules/chat/knowledge";
import { enforceChatRateLimits } from "@/modules/chat/rateLimit";

describe("chat knowledge builder", () => {
  it("extracts meaningful search queries and includes up to 5 catalog matches", () => {
    expect(extractSearchQueries("Do you have any cotton Oxford shirt in size M?")).toEqual([
      "cotton oxford shirt",
      "cotton",
      "oxford",
    ]);

    const products = Array.from({ length: 7 }, (_, i) => ({
      id: `p-${i}`,
      name: `Oxford Shirt ${i}`,
      slug: `oxford-shirt-${i}`,
      brandName: "Vekara",
      pricePaise: 149900 + i * 10000,
      inStock: true,
      sizes: ["M", "L"],
    }));

    const doc = buildKnowledgeDocument({
      question: "cotton oxford shirt",
      settingValues: {
        brand_name: "Vekara Men's Showroom",
        store_address: "Udumalpet, Tamil Nadu",
        returns_window_days: 7,
        cod_enabled: true,
        cod_fee_paise: 5000,
      },
      categories: [{ name: "Shirts", slug: "shirts" }],
      brands: [{ name: "Rare Rabbit" }],
      faqs: [
        {
          id: "faq-1",
          question: "Do shirts shrink?",
          answer: "Pre-washed cotton minimizes shrinkage.",
          keywords: ["cotton", "shirt"],
          is_active: true,
          sort_order: 1,
          updated_at: new Date().toISOString(),
        },
      ],
      products,
    });

    expect(doc).toContain("Udumalpet, Tamil Nadu");
    expect(doc).toContain("Return Window: 7 days");
    expect(doc).toContain("Oxford Shirt 0");
    expect(doc).toContain("/products/oxford-shirt-0");
    expect(doc).toContain("Rs 1,499");
    expect(doc).not.toContain("Oxford Shirt 5");
    expect(doc).not.toContain("Oxford Shirt 6");
  });
});

describe("chat fixed-window rate limiter", () => {
  it("evaluates ip, session per-minute, and session per-hour limits cleanly with retryAfterSeconds", async () => {
    const config = { ipPerMinute: 30, sessionPerMinute: 6, sessionPerHour: 40 };

    const okHit = vi.fn().mockResolvedValue(true);
    const allowedRes = await enforceChatRateLimits({ ipHash: "iphash", sessionId: "sess-1", config }, okHit);
    expect(allowedRes).toEqual({ allowed: true });
    expect(okHit).toHaveBeenCalledTimes(3);

    const ipFail = vi.fn().mockResolvedValueOnce(false);
    const res1 = await enforceChatRateLimits({ ipHash: "iphash", sessionId: "sess-1", config }, ipFail);
    expect(res1.allowed).toBe(false);
    if (!res1.allowed) {
      expect(res1.limitKind).toBe("ip_per_minute");
      expect(res1.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    }

    const sessMinFail = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    const res2 = await enforceChatRateLimits({ ipHash: "iphash", sessionId: "sess-1", config }, sessMinFail);
    expect(res2.allowed).toBe(false);
    if (!res2.allowed) {
      expect(res2.limitKind).toBe("session_per_minute");
      expect(res2.retryAfterSeconds).toBeGreaterThanOrEqual(1);
    }
  });
});
