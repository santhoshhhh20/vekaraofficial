"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { getAnalyticsConsent, setAnalyticsConsent, type AnalyticsConsentState } from "@/lib/analytics/track";
import { storeCopy } from "@/content/copy";

const subscribeConsent = (callback: () => void) => {
  if (typeof window === "undefined") return () => {};
  const handler = () => callback();
  window.addEventListener("vekara:consent-updated", handler);
  window.addEventListener("storage", handler);
  return () => {
    window.removeEventListener("vekara:consent-updated", handler);
    window.removeEventListener("storage", handler);
  };
};

const getConsentServerSnapshot = (): AnalyticsConsentState => "denied";

export function ConsentBanner() {
  const consent = useSyncExternalStore(subscribeConsent, getAnalyticsConsent, getConsentServerSnapshot);
  const [forceOpen, setForceOpen] = useState(false);

  useEffect(() => {
    const openHandler = () => setForceOpen(true);
    window.addEventListener("vekara:open-consent", openHandler);
    return () => window.removeEventListener("vekara:open-consent", openHandler);
  }, []);

  if (!forceOpen && consent !== "unset") return null;

  return (
    <aside
      className="consent-banner consent-banner-bw"
      role="region"
      aria-label={storeCopy.consent.title}
      data-testid="consent-banner"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-black">{storeCopy.consent.title}</h2>
          <p className="mt-1 text-sm leading-relaxed text-black/80">
            {storeCopy.consent.description}
          </p>
        </div>
      </div>
      <div className="consent-actions">
        <button
          type="button"
          className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-black bg-black px-5 text-sm font-semibold text-white transition-opacity hover:opacity-90"
          onClick={() => {
            setAnalyticsConsent("granted");
            setForceOpen(false);
          }}
        >
          {storeCopy.consent.accept}
        </button>
        <button
          type="button"
          className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-black bg-white px-5 text-sm font-semibold text-black transition-colors hover:bg-black hover:text-white"
          onClick={() => {
            setAnalyticsConsent("denied");
            setForceOpen(false);
          }}
        >
          {storeCopy.consent.decline}
        </button>
      </div>
    </aside>
  );
}
