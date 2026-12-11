"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";

const LazyChatWidgetClient = dynamic(
  () => import("./ChatWidgetClient").then((m) => m.ChatWidgetClient),
  { ssr: false },
);

/**
 * Minimal idle-tick loader so storefront first paint and home bundle impact stay near zero.
 */
export function ChatWidget() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const trigger = () => {
      if (!cancelled) setReady(true);
    };

    if (typeof window !== "undefined" && "requestIdleCallback" in window) {
      const id = window.requestIdleCallback(trigger, { timeout: 400 });
      return () => {
        cancelled = true;
        window.cancelIdleCallback(id);
      };
    }

    const timer = setTimeout(trigger, 120);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, []);

  if (!ready) return null;
  return <LazyChatWidgetClient />;
}
