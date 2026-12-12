import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { NextRequest } from "next/server";
import { z } from "zod";
import { apiError, apiSuccess, handleApiError } from "@/lib/api";
import { hasValidSameOrigin } from "@/lib/security/request";
import { requireAdminContext } from "@/modules/users/services/user.service";
import { uploadAdminImage } from "@/modules/admin/services";
const maxUploadBytes = 10 * 1024 * 1024;
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const bucketSchema = z.enum(["product-images", "banners"]);
const uploadFileSchema = z.custom<File>((value) => value instanceof File && allowedTypes.has(value.type) && value.size > 0 && value.size <= maxUploadBytes);

export async function POST(request: NextRequest, context: { params: Promise<{ bucket: string }> }) {
  if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin could not be verified.", 403);
  if (Number(request.headers.get("content-length") ?? 0) > maxUploadBytes + 32_768) return apiError("PAYLOAD_TOO_LARGE", "Upload exceeds the allowed size.", 413);
  try {
    const { user } = await requireAdminContext();
    const { bucket } = await context.params;
    const parsedBucket = bucketSchema.safeParse(bucket);
    if (!parsedBucket.success) return apiError("INVALID_BUCKET", "This upload bucket is not allowed.", 400);
    const form = await request.formData();
    const parsedFile = uploadFileSchema.safeParse(form.get("file"));
    if (!parsedFile.success) return apiError("INVALID_UPLOAD", "Upload a JPEG, PNG, or WebP image under 10 MB.", 400);
    const file = parsedFile.data;
    const input = Buffer.from(await file.arrayBuffer());
    const image = sharp(input, { limitInputPixels: 40_000_000, failOn: "error" });
    const metadata = await image.metadata();
    if (!metadata.width || !metadata.height || !metadata.format || !["jpeg", "png", "webp"].includes(metadata.format) || metadata.width > 8000 || metadata.height > 8000) {
      return apiError("INVALID_IMAGE", "Image dimensions or encoding are not supported.", 400);
    }
    const output = await image.rotate().webp({ quality: 82, effort: 4 }).toBuffer();
    if (output.byteLength > maxUploadBytes) return apiError("PAYLOAD_TOO_LARGE", "Processed image exceeds the allowed size.", 413);
    const result = await uploadAdminImage(user.id, parsedBucket.data, `${randomUUID()}.webp`, output);
    return apiSuccess(result, 201);
  } catch (error) { return handleApiError(error); }
}
