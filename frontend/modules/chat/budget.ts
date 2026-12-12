import "server-only";
import { addDailyUsageTokensRpc, consumeDailyBudgetRpc } from "./repo";

export async function consumeAiDailyBudget(dailyCap: number): Promise<boolean> {
  if (dailyCap <= 0) return false;
  return consumeDailyBudgetRpc(dailyCap);
}

export async function recordAiTokenUsage(inputTokens: number, outputTokens: number): Promise<void> {
  if (inputTokens <= 0 && outputTokens <= 0) return;
  await addDailyUsageTokensRpc(inputTokens, outputTokens);
}
