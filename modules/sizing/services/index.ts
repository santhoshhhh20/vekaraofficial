import "server-only";
import { recommendSizeForBrand, validateBodyMeasurements, type BodyMeasurements, type FitPreference } from "@/lib/sizing";
import { getActiveBrands, getActiveCategories, getSizeRecommendationProducts } from "@/modules/catalog/services";
import * as repository from "@/modules/sizing/repositories";

export type SizeFinderFilters = { brandId?: string; minPricePaise?: number; maxPricePaise?: number; color?: string };

export async function getSizeFinderCategories() { return getActiveCategories(); }
export async function getSavedSizeProfile(userId: string) { return repository.getSavedSizeProfile(userId); }
export async function getBrandSizeChart(brandId: string, categoryId: string) {
  const charts = await repository.getSizeChartsForCategory(categoryId);
  return charts.find((chart) => chart.brand_id === brandId) ?? null;
}

async function rankCharts(categoryId: string, measurements: BodyMeasurements, fitPreference: FitPreference) {
  const charts = await repository.getSizeChartsForCategory(categoryId);
  const brands = await getActiveBrands(charts.map((chart) => chart.brand_id));
  const brandMap = new Map(brands.map((brand) => [brand.id, brand]));
  const ranked = charts.flatMap((chart) => {
    const brand = brandMap.get(chart.brand_id);
    const measurementType = chart.measurement_type === "body" ? "body" : "garment";
    const recommendation = recommendSizeForBrand(measurements, chart.rows, fitPreference, measurementType);
    return brand && recommendation ? [{ brand_id: brand.id, brand_name: brand.name, brand_slug: brand.slug, chart_name: chart.name, measurement_type: chart.measurement_type, ...recommendation }] : [];
  }).sort((a, b) => a.error - b.error || b.confidence - a.confidence || a.brand_name.localeCompare(b.brand_name));
  const comparison = charts.flatMap((chart) => {
    const brand = brandMap.get(chart.brand_id);
    return brand ? [{ brand_id: brand.id, brand_name: brand.name, chart_name: chart.name, measurement_type: chart.measurement_type, rows: chart.rows }] : [];
  }).sort((a, b) => a.brand_name.localeCompare(b.brand_name));
  return { ranked, comparison };
}

export async function analyzeSize(input: { categoryId: string; measurements: BodyMeasurements; fitPreference: FitPreference; userId?: string; filters?: SizeFinderFilters }) {
  const errors = validateBodyMeasurements(input.measurements);
  if (Object.keys(errors).length) return { validationErrors: errors, brands: [], comparison: [], products: [] };
  if (input.userId) await repository.saveSizeProfile(input.userId, input.measurements, input.fitPreference);
  const { ranked, comparison } = await rankCharts(input.categoryId, input.measurements, input.fitPreference);
  const sizesByBrand = Object.fromEntries(ranked.map((entry) => [entry.brand_id, entry.sizeLabel]));
  const suggested = ranked.length ? await getSizeRecommendationProducts({
    categoryId: input.categoryId,
    sizesByBrand,
    ...(input.filters?.brandId ? { brandId: input.filters.brandId } : {}),
    ...(input.filters?.minPricePaise !== undefined ? { minPricePaise: input.filters.minPricePaise } : {}),
    ...(input.filters?.maxPricePaise !== undefined ? { maxPricePaise: input.filters.maxPricePaise } : {}),
    ...(input.filters?.color ? { color: input.filters.color } : {}),
  }) : [];
  const errorByBrand = new Map(ranked.map((entry) => [entry.brand_id, entry.error]));
  const products = suggested.map((product) => ({ ...product, fit_error: errorByBrand.get(product.brand_id) ?? 1 }))
    .sort((a, b) => a.fit_error - b.fit_error || a.price_paise - b.price_paise);
  return { validationErrors: {}, brands: ranked, comparison, products };
}

export async function recommendSize(input: { brandId: string; categoryId: string; measurements: BodyMeasurements; fitPreference: FitPreference }) {
  const errors = validateBodyMeasurements(input.measurements);
  if (Object.keys(errors).length) return null;
  const { ranked } = await rankCharts(input.categoryId, input.measurements, input.fitPreference);
  return ranked.find((brand) => brand.brand_id === input.brandId) ?? null;
}

export async function recommendForProfile(input: { userId: string; brandId: string; categoryId: string }) {
  const profile = await repository.getSavedSizeProfile(input.userId);
  if (!profile) return null;
  return recommendSize({
    brandId: input.brandId,
    categoryId: input.categoryId,
    fitPreference: profile.fit_preference === "slim" || profile.fit_preference === "relaxed" ? profile.fit_preference : "regular",
    measurements: { chest_cm: profile.chest_cm, waist_cm: profile.waist_cm, length_cm: profile.length_cm, shoulder_cm: profile.shoulder_cm, inseam_cm: profile.inseam_cm },
  });
}
