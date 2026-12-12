import "server-only";
import { createPublicSupabaseClient, createServiceSupabaseClient } from "@/lib/supabase/server-client";
import type { BodyMeasurements, FitPreference } from "@/lib/sizing";

export async function getSizeChartsForCategory(categoryId: string) {
  const supabase = createPublicSupabaseClient();
  const { data: charts, error } = await supabase.from("size_charts").select("id,brand_id,name,measurement_type").eq("category_id", categoryId);
  if (error) throw error;
  if (charts.length === 0) return [];
  const { data: rows, error: rowError } = await supabase.from("size_chart_rows").select("size_chart_id,size_label,chest_cm,waist_cm,length_cm,shoulder_cm,inseam_cm,sort_order").in("size_chart_id", charts.map((chart) => chart.id)).order("sort_order");
  if (rowError) throw rowError;
  return charts.map((chart) => ({ ...chart, rows: rows.filter((row) => row.size_chart_id === chart.id).map((row) => ({
    size_label: row.size_label, chest_cm: row.chest_cm, waist_cm: row.waist_cm, length_cm: row.length_cm,
    shoulder_cm: row.shoulder_cm, inseam_cm: row.inseam_cm, sort_order: row.sort_order,
  })) }));
}

export async function getSavedSizeProfile(userId: string) {
  const { data, error } = await createServiceSupabaseClient().from("size_profiles").select("chest_cm,waist_cm,length_cm,shoulder_cm,inseam_cm,fit_preference,updated_at").eq("user_id", userId).maybeSingle();
  if (error) throw error;
  return data;
}

export async function saveSizeProfile(userId: string, measurements: BodyMeasurements, fitPreference: FitPreference) {
  const { error } = await createServiceSupabaseClient().from("size_profiles").upsert({
    user_id: userId,
    chest_cm: measurements.chest_cm ?? null,
    waist_cm: measurements.waist_cm ?? null,
    length_cm: measurements.length_cm ?? null,
    shoulder_cm: measurements.shoulder_cm ?? null,
    inseam_cm: measurements.inseam_cm ?? null,
    fit_preference: fitPreference,
    updated_at: new Date().toISOString(),
  }, { onConflict: "user_id" });
  if (error) throw error;
}
