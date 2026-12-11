import { NextResponse } from "next/server";
import { z } from "zod";
export type ApiSuccess<T> = { ok: true; data: T; error: null };
export type ApiFailure = { ok: false; data: null; error: { code: string; message: string } };
export type ApiEnvelope<T> = ApiSuccess<T> | ApiFailure;
export class ApiException extends Error {
  constructor(public readonly code: string, message: string, public readonly status = 400) { super(message); this.name = "ApiException"; }
}
export function apiSuccess<T>(data: T, status = 200): NextResponse<ApiSuccess<T>> { return NextResponse.json({ ok: true, data, error: null }, { status, headers: { "Cache-Control": "private, no-store" } }); }
export function apiError(code: string, message: string, status = 400): NextResponse<ApiFailure> { return NextResponse.json({ ok: false, data: null, error: { code, message } }, { status, headers: { "Cache-Control": "private, no-store", ...(status === 429 ? { "Retry-After": "60" } : {}) } }); }
export function apiValidationError(error: z.ZodError): NextResponse<ApiFailure> {
  const message = error.issues.map((issue) => `${issue.path.join(".") || "request"}: ${issue.message}`).join("; ");
  return apiError("VALIDATION_ERROR", message, 400);
}
export function handleApiError(error: unknown): NextResponse<ApiFailure> {
  if (error instanceof ApiException) return apiError(error.code, error.message, error.status);
  if (error instanceof z.ZodError) return apiValidationError(error);
  if (error instanceof Error && ["Insufficient stock.", "Insufficient stock", "Invalid pagination cursor."].includes(error.message)) return apiError("INVALID_REQUEST", error.message, 400);
  return apiError("INTERNAL_SERVER_ERROR", "An unexpected error occurred.", 500);
}
