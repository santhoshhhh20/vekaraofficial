import { describe, expect, it } from "vitest";
import { extractSessionTimestampSeconds } from "@/lib/security/session";

describe("extractSessionTimestampSeconds", () => {
  it("prefers explicit auth_time, then amr[0].timestamp, then iat", () => {
    expect(extractSessionTimestampSeconds({ auth_time: 1000, iat: 900 })).toBe(1000);
    expect(extractSessionTimestampSeconds({ amr: [{ method: "password", timestamp: 950 }], iat: 900 })).toBe(950);
    expect(extractSessionTimestampSeconds({ iat: 900 })).toBe(900);
    expect(extractSessionTimestampSeconds(null)).toBeNull();
  });
});
