import { apiSuccess } from "@/lib/api";
export async function GET() { return apiSuccess({ service: "vekara", status: "ready" }); }
