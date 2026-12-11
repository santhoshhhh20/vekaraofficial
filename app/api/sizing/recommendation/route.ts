import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError, apiValidationError } from "@/lib/api";
import { clientAddressKey, hasValidSameOrigin, isRateLimited } from "@/lib/security/request";
import { analyzeSize } from "@/modules/sizing/services";
import { getAuthContext } from "@/modules/users/services/user.service";
import { MEASUREMENT_CONFIG } from "@/lib/sizing/config";

const measurement = (key: keyof typeof MEASUREMENT_CONFIG, required = false) => {
  const config = MEASUREMENT_CONFIG[key];
  const value = z.number({ error: `${key.replace("_cm", "")} must be a number in centimeters.` }).finite()
    .min(config.minCm, `${key.replace("_cm", "")} must be at least ${config.minCm} cm.`)
    .max(config.maxCm, `${key.replace("_cm", "")} must be at most ${config.maxCm} cm.`);
  return required ? value : value.nullable().optional();
};
const schema = z.object({
  category_id: z.string().uuid("Choose a valid category."),
  measurements: z.object({
    chest_cm: measurement("chest_cm", true), waist_cm: measurement("waist_cm", true),
    length_cm: measurement("length_cm"), shoulder_cm: measurement("shoulder_cm"), inseam_cm: measurement("inseam_cm"),
  }),
  fit_preference: z.enum(["slim", "regular", "relaxed"]).default("regular"),
  filters: z.object({ brand_id: z.string().uuid().optional(), min_price_paise: z.number().int().nonnegative().optional(), max_price_paise: z.number().int().nonnegative().optional(), color: z.string().trim().max(40).optional() }).optional(),
}).superRefine((input, context) => {
  if (input.filters?.min_price_paise !== undefined && input.filters.max_price_paise !== undefined && input.filters.min_price_paise > input.filters.max_price_paise) {
    context.addIssue({ code: "custom", path: ["filters", "min_price_paise"], message: "Minimum price must be at most maximum price." });
  }
});

export async function POST(request: NextRequest) {
  try {
    if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin is not allowed.", 403);
    if (await isRateLimited("size-finder", [clientAddressKey(request)], 300, 20)) return apiError("RATE_LIMITED", "Try again in a few minutes.", 429);
    let body: unknown;
    try { body = await request.json(); } catch { return apiError("INVALID_JSON", "Request body must be valid JSON.", 400); }
    const parsed = schema.safeParse(body);
    if (!parsed.success) return apiValidationError(parsed.error);
    const { user } = await getAuthContext();
    const result = await analyzeSize({
      categoryId: parsed.data.category_id,
      measurements: parsed.data.measurements,
      fitPreference: parsed.data.fit_preference,
      ...(user?.id ? { userId: user.id } : {}),
      filters: {
        ...(parsed.data.filters?.brand_id ? { brandId: parsed.data.filters.brand_id } : {}),
        ...(parsed.data.filters?.min_price_paise !== undefined ? { minPricePaise: parsed.data.filters.min_price_paise } : {}),
        ...(parsed.data.filters?.max_price_paise !== undefined ? { maxPricePaise: parsed.data.filters.max_price_paise } : {}),
        ...(parsed.data.filters?.color ? { color: parsed.data.filters.color } : {}),
      },
    });
    return apiSuccess(result);
  } catch (error) { return handleApiError(error); }
}
