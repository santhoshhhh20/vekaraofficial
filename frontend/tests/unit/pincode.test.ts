import { describe, expect, it } from "vitest";
import { lookupIndianPincode } from "@/lib/validation/pincode";

describe("Indian pincode lookup for checkout effort reduction", () => {
  it("resolves Udumalpet and Tamil Nadu districts accurately", () => {
    expect(lookupIndianPincode("642126")).toEqual({
      pincode: "642126",
      state: "Tamil Nadu",
      cityHint: "Udumalpet",
      zone: "tamil-nadu",
    });
    expect(lookupIndianPincode("600001")).toEqual({
      pincode: "600001",
      state: "Tamil Nadu",
      cityHint: "Chennai",
      zone: "tamil-nadu",
    });
  });

  it("resolves other major Indian metro regions", () => {
    expect(lookupIndianPincode("560001")?.state).toBe("Karnataka");
    expect(lookupIndianPincode("560001")?.cityHint).toBe("Bengaluru");
    expect(lookupIndianPincode("400001")?.state).toBe("Maharashtra");
    expect(lookupIndianPincode("110001")?.state).toBe("Delhi");
  });

  it("rejects malformed or invalid Indian pincodes cleanly", () => {
    expect(lookupIndianPincode("")).toBeNull();
    expect(lookupIndianPincode("012345")).toBeNull();
    expect(lookupIndianPincode("64212")).toBeNull();
    expect(lookupIndianPincode("6421267")).toBeNull();
    expect(lookupIndianPincode("abcdef")).toBeNull();
  });
});
