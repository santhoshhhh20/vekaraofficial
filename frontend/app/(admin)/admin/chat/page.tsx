import { redirect } from "next/navigation";
import { AdminChatDashboard } from "@/components/chat/AdminChatDashboard";
import { buildStorefrontSettings } from "@/lib/brand/storefront-settings";
import { getSiteSettingValues } from "@/modules/admin/services";
import {
  getTodayUsageAdmin,
  listAllFaqsAdmin,
  listHandoffQueueAdmin,
  listRecentQuestionsAdmin,
} from "@/modules/chat/repo";
import { CHAT_SETTING_KEYS } from "@/modules/chat/service";
import { requireAdminContext } from "@/modules/users/services/user.service";

export const dynamic = "force-dynamic";

export default async function AdminChatPage() {
  try {
    await requireAdminContext();
  } catch {
    redirect("/admin/login");
  }

  const [usage, handoffs, questions, faqs, settingValues] = await Promise.all([
    getTodayUsageAdmin(),
    listHandoffQueueAdmin(40),
    listRecentQuestionsAdmin(200),
    listAllFaqsAdmin(),
    getSiteSettingValues([...CHAT_SETTING_KEYS]),
  ]);

  const storefront = buildStorefrontSettings(settingValues);

  return (
    <AdminChatDashboard
      initialUsage={usage}
      initialHandoffs={handoffs}
      initialQuestions={questions}
      initialFaqs={faqs}
      whatsappUrl={storefront.whatsappUrl ?? ""}
    />
  );
}
