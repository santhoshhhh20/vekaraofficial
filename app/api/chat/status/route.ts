import { apiSuccess } from "@/lib/api";
import { getChatPublicStatus } from "@/modules/chat/service";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
};

export async function GET() {
  try {
    const status = await getChatPublicStatus();
    const response = apiSuccess(status);
    Object.entries(NO_STORE_HEADERS).forEach(([key, value]) => response.headers.set(key, value));
    return response;
  } catch (error) {
    console.error("[chat.status] failed", { message: error instanceof Error ? error.message : "unknown" });
    const response = apiSuccess({
      enabled: false,
      whatsappUrl: "",
      welcome: "Hi, welcome to Vekara. How can I help you today?",
      disclosure:
        "You are chatting with Vekara's AI assistant. Please do not share card, UPI PIN, OTP, or password details here.",
    });
    Object.entries(NO_STORE_HEADERS).forEach(([key, value]) => response.headers.set(key, value));
    return response;
  }
}
