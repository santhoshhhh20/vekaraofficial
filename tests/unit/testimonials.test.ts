import { describe, expect, it } from "vitest";
import { VEKARA_TEST_TESTIMONIALS, distributeTestimonialsIntoColumns, getInitials } from "@/lib/brand/testimonials";

describe("Vekara Tamil Nadu vertical marquee testimonials", () => {
  it("contains English reviews tailored to Vekara with Tamil Nadu customer names", () => {
    expect(VEKARA_TEST_TESTIMONIALS.length).toBeGreaterThanOrEqual(10);
    for (const entry of VEKARA_TEST_TESTIMONIALS) {
      expect(entry.name.length).toBeGreaterThan(2);
      expect(entry.review.toLowerCase()).toContain("vekara");
      expect(entry.avatar).toBeUndefined();
    }
    expect(getInitials("Karthikeyan Subramanian")).toBe("KS");
    expect(getInitials("Gokulakrishnan K")).toBe("GK");
  });

  it("distributes testimonials across five vertical columns without empty columns", () => {
    const columns = distributeTestimonialsIntoColumns(VEKARA_TEST_TESTIMONIALS, 5);
    expect(columns).toHaveLength(5);
    for (const column of columns) {
      expect(column.length).toBeGreaterThan(0);
    }
  });
});
