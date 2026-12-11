import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env", () => ({
  env: {
    APP_VERSION: "0.1.0",
  },
}));

import { GET } from "@/app/api/health/live/route";

describe("GET /api/health/live", () => {
  it("returns 200 live envelope with Cache-Control no-store without touching database", async () => {
    const response = GET();
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    const json = await response.json();
    expect(json).toEqual({
      ok: true,
      error: null,
      data: {
        status: "live",
        version: "0.1.0",
      },
    });
  });
});
