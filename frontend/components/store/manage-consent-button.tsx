"use client";

import { storeCopy } from "@/content/copy";

export function ManageConsentButton() {
  return (
    <button
      type="button"
      className="inline-flex min-h-[36px] items-center text-xs text-[#4B5563] underline underline-offset-4 hover:text-[#111827]"
      onClick={() => window.dispatchEvent(new Event("vekara:open-consent"))}
    >
      {storeCopy.footer.manageConsent}
    </button>
  );
}
