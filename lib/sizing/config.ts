import type { FitPreference, MeasurementKey } from "./index";

export const EASE_ALLOWANCE_CM: Record<FitPreference, Record<MeasurementKey, number>> = {
  slim: { chest_cm: 4, waist_cm: 3, length_cm: 1, shoulder_cm: 1, inseam_cm: 1 },
  regular: { chest_cm: 10, waist_cm: 6, length_cm: 2, shoulder_cm: 2, inseam_cm: 2 },
  relaxed: { chest_cm: 17, waist_cm: 10, length_cm: 3, shoulder_cm: 3, inseam_cm: 3 },
};

export const MEASUREMENT_CONFIG: Record<MeasurementKey, { weight: number; toleranceCm: number; minCm: number; maxCm: number }> = {
  chest_cm: { weight: 0.4, toleranceCm: 8, minCm: 60, maxCm: 160 },
  waist_cm: { weight: 0.3, toleranceCm: 8, minCm: 40, maxCm: 180 },
  length_cm: { weight: 0.1, toleranceCm: 12, minCm: 30, maxCm: 180 },
  shoulder_cm: { weight: 0.1, toleranceCm: 8, minCm: 25, maxCm: 80 },
  inseam_cm: { weight: 0.1, toleranceCm: 12, minCm: 30, maxCm: 120 },
};

export const BETWEEN_SIZE_ERROR_GAP = 0.1;
export const CONFIDENCE = { errorScale: 1.5, errorShare: 75, marginScale: 0.5, marginShare: 25, high: 80, medium: 55 } as const;
export const CM_PER_INCH = 2.54;
