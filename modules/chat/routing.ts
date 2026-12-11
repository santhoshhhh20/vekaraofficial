import type { ChatHandoffReason } from "./schemas";

export interface HandoffRouteMatch {
  reason: ChatHandoffReason;
  reply: string;
}

export const HANDOFF_FIXED_REPLY =
  "For order, payment, and refund questions, our team can help you directly on WhatsApp.";

export const BULK_HANDOFF_REPLY =
  "For bulk, wholesale, or custom orders, our team can assist you directly on WhatsApp.";

export const HUMAN_HANDOFF_REPLY =
  "You can reach our showroom team directly on WhatsApp for personal assistance.";

interface RouteRule {
  reason: ChatHandoffReason;
  reply: string;
  patterns: RegExp[];
  tamilTerms: string[];
}

const ROUTE_RULES: RouteRule[] = [
  {
    reason: "payment_or_refund",
    reply: HANDOFF_FIXED_REPLY,
    patterns: [
      /\brefund(s|ed|ing)?\b/i,
      /\bmoney\s+(deducted|debited|stuck|lost|cut|back)\b/i,
      /\bamount\s+(deducted|debited)\b/i,
      /\bdouble\s+(charge|charged|debit|debited|payment)\b/i,
      /\bcharged\s+twice\b/i,
      /\bpayment\s+(fail|failed|failure|error|issue|problem|pending|stuck|not\s+updated)\b/i,
      /\b(upi|card|cashfree)\s+(fail|failed|failure|error|deducted)\b/i,
      /\bfailed\s+payment\b/i,
    ],
    tamilTerms: ["ரீபண்ட்", "பணம் பிடித்தம்", "பணம் கட்", "பணம் திரும்ப", "பேமெண்ட் பிரச்சனை", "பேமெண்ட் ஃபெயில்"],
  },
  {
    reason: "complaint",
    reply: HANDOFF_FIXED_REPLY,
    patterns: [
      /\bcomplaint(s)?\b/i,
      /\bdamaged\b/i,
      /\bdefective\b/i,
      /\bwrong\s+(item|product|size|order|colour|color)\b/i,
      /\bmissing\s+(item|product)\b/i,
      /\bbad\s+quality\b/i,
      /\btorn\b/i,
    ],
    tamilTerms: ["புகார்", "சேதம்", "தவறான பொருள்", "கிழிந்த"],
  },
  {
    reason: "bulk_or_custom",
    reply: BULK_HANDOFF_REPLY,
    patterns: [
      /\bbulk(\s+order(s)?)?\b/i,
      /\bwholesale\b/i,
      /\bcustom\s+order(s)?\b/i,
      /\bcustomi[sz]e(d|ation)?\b/i,
      /\bcorporate\s+order(s)?\b/i,
      /\buniform\s+order(s)?\b/i,
    ],
    tamilTerms: ["மொத்த ஆர்டர்", "மொத்தமாக", "ஹோல்சேல்", "பல்க்"],
  },
  {
    reason: "human_requested",
    reply: HUMAN_HANDOFF_REPLY,
    patterns: [
      /\b(talk|speak|chat|connect)\s+(to|with)\s+(a\s+)?(human|person|agent|staff|representative|someone|real\s+person)\b/i,
      /\b(human|real)\s+(agent|person|support|staff)\b/i,
      /\bcustomer\s+care\b/i,
      /\bcall\s+me\b/i,
      /\btalk\s+to\s+owner\b/i,
      /\bspeak\s+to\s+manager\b/i,
    ],
    tamilTerms: ["மனிதர்", "ஸ்டாப்", "நபர்", "பேச வேண்டும்", "பேசணும்", "கஸ்டமர் கேர்"],
  },
  {
    reason: "order_or_delivery",
    reply: HANDOFF_FIXED_REPLY,
    patterns: [
      /\b(my|track|check|cancel|where\s+is(\s+my)?|update\s+on)\s+(order|shipment|parcel|package)\b/i,
      /\border\s+(status|tracking|id|number|delayed|delay|late|missing|not\s+received|cancel|cancellation)\b/i,
      /\bdelivery\s+(status|delay|delayed|late|issue|problem|not\s+received)\b/i,
      /\btracking\s+(id|number|link|status)\b/i,
      /\bnot\s+delivered\b/i,
      /\bwhen\s+will\s+my\s+order\b/i,
    ],
    tamilTerms: ["ஆர்டர்", "டிராக்", "பார்சல்", "டெலிவரி நிலை", "எப்போது வரும்"],
  },
];

export interface CustomHandoffRuleInput {
  reason: ChatHandoffReason;
  keywords: string[];
}

/**
 * Deterministic pre-AI handoff rules so order, payment, refund, complaint, bulk,
 * and human-support requests go straight to WhatsApp with zero AI cost.
 */
export function matchHandoffRoute(
  input: string,
  extraRules: CustomHandoffRuleInput[] = [],
): HandoffRouteMatch | null {
  const normalized = input.trim();
  if (!normalized) {
    return null;
  }

  for (const rule of ROUTE_RULES) {
    if (rule.patterns.some((pattern) => pattern.test(normalized))) {
      return { reason: rule.reason, reply: rule.reply };
    }
    if (rule.tamilTerms.some((term) => normalized.includes(term))) {
      return { reason: rule.reason, reply: rule.reply };
    }
  }

  const lower = normalized.toLowerCase();
  for (const custom of extraRules) {
    for (const rawKeyword of custom.keywords) {
      const keyword = rawKeyword.trim().toLowerCase();
      if (!keyword) continue;
      if (lower.includes(keyword)) {
        const reply =
          custom.reason === "bulk_or_custom"
            ? BULK_HANDOFF_REPLY
            : custom.reason === "human_requested"
              ? HUMAN_HANDOFF_REPLY
              : HANDOFF_FIXED_REPLY;
        return { reason: custom.reason, reply };
      }
    }
  }

  return null;
}
