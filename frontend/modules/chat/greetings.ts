export type LocalChatIntent = "greeting" | "thanks" | "goodbye";

export interface LocalGreetingMatch {
  intent: LocalChatIntent;
  reply: string;
}

const GREETING_PHRASES = new Set([
  "hi",
  "hello",
  "hey",
  "hii",
  "vanakkam",
  "good morning",
  "good afternoon",
  "good evening",
]);

const THANKS_PHRASES = new Set(["thanks", "thank you", "nandri"]);

const GOODBYE_PHRASES = new Set(["bye", "goodbye", "see you"]);

export const DEFAULT_CHAT_WELCOME = "Hi, welcome to Vekara. How can I help you today?";
export const THANKS_REPLY = "You're welcome. Is there anything else I can help you with?";
export const GOODBYE_REPLY = "Thank you for visiting Vekara. Reach out anytime if you need help.";

/**
 * Matches brief greetings, thanks, and goodbyes without calling the AI model.
 * Any message containing a question mark or more than 4 words is routed to the AI.
 */
export function matchLocalGreeting(input: string, welcomeMessage?: string): LocalGreetingMatch | null {
  const trimmed = input.trim();
  if (!trimmed || trimmed.includes("?")) {
    return null;
  }

  const normalized = trimmed
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (!normalized) {
    return null;
  }

  const wordCount = normalized.split(" ").length;
  if (wordCount > 4) {
    return null;
  }

  if (GREETING_PHRASES.has(normalized)) {
    return {
      intent: "greeting",
      reply: welcomeMessage?.trim() || DEFAULT_CHAT_WELCOME,
    };
  }

  if (THANKS_PHRASES.has(normalized)) {
    return {
      intent: "thanks",
      reply: THANKS_REPLY,
    };
  }

  if (GOODBYE_PHRASES.has(normalized)) {
    return {
      intent: "goodbye",
      reply: GOODBYE_REPLY,
    };
  }

  return null;
}
