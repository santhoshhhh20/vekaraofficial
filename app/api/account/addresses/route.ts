import { NextRequest } from "next/server";
import { z } from "zod";
import { addressSchema, uuidSchema } from "@/lib/validation";
import { apiError, apiSuccess, handleApiError, apiValidationError } from "@/lib/api";
import { hasValidSameOrigin } from "@/lib/security/request";
import { getCurrentCustomerAddresses, saveCurrentCustomerAddress, deleteCurrentCustomerAddress } from "@/modules/users/services/user.service";
export async function GET() { try { return apiSuccess(await getCurrentCustomerAddresses()); } catch (error) { return handleApiError(error); } }
export async function POST(request: NextRequest) { if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin is not allowed.", 403); try { const body = await request.json() as unknown; const parsed = z.object({ id: uuidSchema.optional(), address: addressSchema }).safeParse(body); if (!parsed.success) return apiValidationError(parsed.error); return apiSuccess(await saveCurrentCustomerAddress(parsed.data.address, parsed.data.id)); } catch (error) { return handleApiError(error); } }
export async function DELETE(request: NextRequest) { if (!hasValidSameOrigin(request)) return apiError("CSRF_REJECTED", "Request origin is not allowed.", 403); try { const parsed = z.object({ id: uuidSchema }).safeParse(await request.json()); if (!parsed.success) return apiValidationError(parsed.error); return apiSuccess(await deleteCurrentCustomerAddress(parsed.data.id)); } catch (error) { return handleApiError(error); } }
