"use client";

import Script from "next/script";
import { useSyncExternalStore } from "react";
import { getAnalyticsConsent, type AnalyticsConsentState } from "@/lib/analytics/track";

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

const serverConsentSnapshot = (): AnalyticsConsentState => "denied";

export function AnalyticsScripts({ gaId, clarityId }: { gaId: string | null; clarityId: string | null }) {
  const consent = useSyncExternalStore(subscribeConsent, getAnalyticsConsent, serverConsentSnapshot);

  if (consent !== "granted") return null;

  return (
    <>
      {gaId && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
          <Script id="vekara-ga4-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${gaId}',{anonymize_ip:true,allow_google_signals:false});`}
          </Script>
        </>
      )}
      {clarityId && (
        <Script id="vekara-clarity-init" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${clarityId}");window.clarity&&window.clarity("consent");`}
        </Script>
      )}
    </>
  );
}
