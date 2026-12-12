import { describe, expect, it } from "vitest";
import { calculateFitError, cmToInches, confidenceFor, recommendSizeForBrand, validateBodyMeasurements, type SizeChartMeasurement } from "@/lib/sizing";

const bodyChart: SizeChartMeasurement[] = [
  { size_label: "S", chest_cm: 90, waist_cm: 80, length_cm: 68, shoulder_cm: 42, inseam_cm: 76, sort_order: 1 },
  { size_label: "M", chest_cm: 100, waist_cm: 90, length_cm: 70, shoulder_cm: 44, inseam_cm: 78, sort_order: 2 },
  { size_label: "L", chest_cm: 110, waist_cm: 100, length_cm: 72, shoulder_cm: 46, inseam_cm: 80, sort_order: 3 },
];

describe("size analysis", () => {
  it("finds an exact body-chart fit and gives high confidence with a clear second choice", () => {
    const result = recommendSizeForBrand({ chest_cm: 90, waist_cm: 80 }, bodyChart, "regular", "body");
    expect(result?.sizeLabel).toBe("S");
    expect(result?.error).toBe(0);
    expect(result?.confidenceBand).toBe("High");
  });

  it.each([
    ["slim", 94, 83], ["regular", 100, 86], ["relaxed", 107, 90],
  ] as const)("converts garment charts to body equivalents for %s fit", (fit, garmentChest, garmentWaist) => {
    const row = { size_label: "M", chest_cm: garmentChest, waist_cm: garmentWaist, sort_order: 1 };
    expect(calculateFitError({ chest_cm: 90, waist_cm: 80 }, row, fit, "garment")).toBe(0);
  });

  it("uses provided measurements only and tolerates absent optional dimensions", () => {
    expect(calculateFitError({ chest_cm: 100, waist_cm: 90, inseam_cm: null }, bodyChart[1], "regular", "body")).toBe(0);
    const chestOnlyError = calculateFitError({ chest_cm: 90, waist_cm: 80 }, { size_label: "M", chest_cm: 100, waist_cm: null, sort_order: 1 }, "regular", "body");
    expect(chestOnlyError).toBeCloseTo(1.25);
  });

  it.each(["slim", "regular", "relaxed"] as const)("recommends the correct side of a between-size result for %s fit", (fit) => {
    const rows: SizeChartMeasurement[] = [
      { size_label: "M", chest_cm: 94, waist_cm: 82, sort_order: 2 },
      { size_label: "L", chest_cm: 96, waist_cm: 82, sort_order: 3 },
    ];
    const result = recommendSizeForBrand({ chest_cm: 95, waist_cm: 82 }, rows, fit, "body");
    expect(result?.betweenSizes).toBe(true);
    expect(result?.sizeLabel).toBe(fit === "slim" ? "M" : "L");
    expect(result?.alternateSize).toBe(fit === "slim" ? "L" : "M");
  });

  it("accepts configured boundary measurements and reports a field-specific error for every invalid field", () => {
    expect(validateBodyMeasurements({ chest_cm: 60, waist_cm: 40 })).toEqual({});
    expect(validateBodyMeasurements({ chest_cm: 160, waist_cm: 180, length_cm: 180, shoulder_cm: 80, inseam_cm: 120 })).toEqual({});
    const errors = validateBodyMeasurements({ chest_cm: 59, waist_cm: 181, length_cm: 181, shoulder_cm: 24, inseam_cm: 121 });
    expect(Object.keys(errors).sort()).toEqual(["chest_cm", "inseam_cm", "length_cm", "shoulder_cm", "waist_cm"]);
    expect(errors.chest_cm).toContain("60 and 160 cm");
    expect(validateBodyMeasurements({ chest_cm: null, waist_cm: null })).toMatchObject({ chest_cm: "chest is required.", waist_cm: "waist is required." });
  });

  it("returns no recommendation when there are no comparable chart rows", () => {
    expect(recommendSizeForBrand({ chest_cm: 90, waist_cm: 80 }, [], "regular", "body")).toBeNull();
  });

  it("keeps unit conversion display-only and assigns confidence bands from configured error and margin", () => {
    expect(cmToInches(2.54)).toBe(1);
    expect(confidenceFor(0, 0.5)).toMatchObject({ confidence: 100, confidenceBand: "High" });
    expect(confidenceFor(1.2, 0)).toMatchObject({ confidenceBand: "Low" });
  });
});
