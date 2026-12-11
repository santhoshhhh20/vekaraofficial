import { BETWEEN_SIZE_ERROR_GAP, CM_PER_INCH, CONFIDENCE, EASE_ALLOWANCE_CM, MEASUREMENT_CONFIG } from "./config";

export type FitPreference = "slim" | "regular" | "relaxed";
export type MeasurementKey = "chest_cm" | "waist_cm" | "length_cm" | "shoulder_cm" | "inseam_cm";
export type BodyMeasurements = Partial<Record<MeasurementKey, number | null>>;
export type MeasurementType = "body" | "garment";
export type SizeChartMeasurement = BodyMeasurements & { size_label: string; sort_order: number };
export type RankedSize = { sizeLabel: string; error: number; row: SizeChartMeasurement };
export type SizeRecommendation = RankedSize & { confidence: number; confidenceBand: "High" | "Medium" | "Low"; betweenSizes: boolean; alternateSize?: string };

const measurementKeys = Object.keys(MEASUREMENT_CONFIG) as MeasurementKey[];
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function validateBodyMeasurements(measurements: BodyMeasurements): Partial<Record<MeasurementKey, string>> {
  const errors: Partial<Record<MeasurementKey, string>> = {};
  for (const key of measurementKeys) {
    const value = measurements[key];
    if (value == null && (key === "chest_cm" || key === "waist_cm")) errors[key] = `${key.replace("_cm", "")} is required.`;
    else if (value != null && (!Number.isFinite(value) || value < MEASUREMENT_CONFIG[key].minCm || value > MEASUREMENT_CONFIG[key].maxCm)) {
      errors[key] = `Enter a ${key.replace("_cm", "")} measurement between ${MEASUREMENT_CONFIG[key].minCm} and ${MEASUREMENT_CONFIG[key].maxCm} cm.`;
    }
  }
  return errors;
}

export function calculateFitError(user: BodyMeasurements, row: SizeChartMeasurement, fit: FitPreference, measurementType: MeasurementType): number | null {
  let weightedError = 0;
  let availableWeight = 0;
  for (const key of measurementKeys) {
    const userValue = user[key];
    const chartValue = row[key];
    if (userValue == null || chartValue == null || !Number.isFinite(userValue) || !Number.isFinite(chartValue)) continue;
    const targetBodyValue = measurementType === "garment" ? chartValue - EASE_ALLOWANCE_CM[fit][key] : chartValue;
    const config = MEASUREMENT_CONFIG[key];
    weightedError += config.weight * Math.abs(userValue - targetBodyValue) / config.toleranceCm;
    availableWeight += config.weight;
  }
  return availableWeight === 0 ? null : weightedError / availableWeight;
}

export function confidenceFor(bestError: number, margin: number | null) {
  const errorScore = Math.max(0, 1 - bestError / CONFIDENCE.errorScale) * CONFIDENCE.errorShare;
  const marginScore = margin == null ? 0 : clamp(margin / CONFIDENCE.marginScale, 0, 1) * CONFIDENCE.marginShare;
  const confidence = Math.round(clamp(errorScore + marginScore, 0, 100));
  const confidenceBand = confidence >= CONFIDENCE.high ? "High" : confidence >= CONFIDENCE.medium ? "Medium" : "Low";
  return { confidence, confidenceBand } as const;
}

export function recommendSizeForBrand(measurements: BodyMeasurements, rows: SizeChartMeasurement[], fit: FitPreference, measurementType: MeasurementType): SizeRecommendation | null {
  const ranked: RankedSize[] = rows.map((row) => ({ sizeLabel: row.size_label, error: calculateFitError(measurements, row, fit, measurementType) ?? Number.POSITIVE_INFINITY, row }))
    .filter((result) => Number.isFinite(result.error))
    .sort((a, b) => a.error - b.error || a.row.sort_order - b.row.sort_order || a.sizeLabel.localeCompare(b.sizeLabel));
  const best = ranked[0];
  if (!best) return null;
  const second = ranked[1];
  const margin = second ? second.error - best.error : null;
  const betweenSizes = Boolean(second && margin! <= BETWEEN_SIZE_ERROR_GAP);
  let chosen = best;
  let alternateSize: string | undefined;
  if (betweenSizes && second) {
    const [smaller, larger] = [best, second].sort((a, b) => a.row.sort_order - b.row.sort_order);
    chosen = fit === "slim" ? smaller : larger;
    alternateSize = chosen.sizeLabel === smaller.sizeLabel ? larger.sizeLabel : smaller.sizeLabel;
  }
  return { ...chosen, ...confidenceFor(best.error, margin), betweenSizes, ...(alternateSize ? { alternateSize } : {}) };
}

export function cmToInches(value: number): number { return Math.round((value / CM_PER_INCH) * 10) / 10; }
