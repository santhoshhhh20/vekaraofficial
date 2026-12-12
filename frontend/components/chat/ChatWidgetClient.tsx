"use client";

import dynamic from "next/dynamic";
import { MessageSquare } from "lucide-react";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatHistoryMessage, ChatPublicStatus } from "@/modules/chat/schemas";
import type { UiChatMessage } from "./ChatPanel";
import "./chat-widget.css";

const LazyChatPanel = dynamic(() => import("./ChatPanel").then((m) => m.ChatPanel), {
  ssr: false,
});

export function ChatWidgetClient() {
  const pathname = usePathname();
  const [status, setStatus] = useState<ChatPublicStatus | null>(null);
  const [history, setHistory] = useState<ChatHistoryMessage[]>([]);
  const [historyLoaded, setHistoryLoaded] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [stickyCartVisible, setStickyCartVisible] = useState(false);
  const launcherRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/chat/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { ok?: boolean; data?: ChatPublicStatus } | null) => {
        if (!active || !payload?.ok || !payload.data) return;
        setStatus(payload.data);
      })
      .catch(() => {
        // Hide launcher cleanly if status cannot be retrieved.
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const update = (event: Event) => {
      setStickyCartVisible(Boolean((event as CustomEvent<{ visible?: boolean }>).detail?.visible));
    };
    window.addEventListener("vekara:sticky-cart", update);
    return () => window.removeEventListener("vekara:sticky-cart", update);
  }, []);

  const handleOpen = useCallback(async () => {
    if (!historyLoaded) {
      try {
        const res = await fetch("/api/chat/history", { cache: "no-store" });
        if (res.ok) {
          const json = (await res.json()) as { ok?: boolean; data?: { messages?: ChatHistoryMessage[] } };
          if (json.ok && Array.isArray(json.data?.messages)) {
            setHistory(json.data.messages);
          }
        }
      } catch {
        // Proceed with empty local history on network hiccup.
      } finally {
        setHistoryLoaded(true);
      }
    }
    setIsOpen(true);
  }, [historyLoaded]);

  const handleClose = useCallback(() => {
    setIsOpen(false);
    requestAnimationFrame(() => {
      launcherRef.current?.focus();
    });
  }, []);

  const handleMessagesChange = useCallback(
    (uiMsgs: UiChatMessage[]) => {
      setHistory(
        uiMsgs.map((msg) => ({
          id: msg.id,
          role: msg.role,
          content: msg.content,
          source: "ai",
          handoff: Boolean(msg.handoffUrl),
          createdAt: new Date().toISOString(),
        })),
      );
    },
    [],
  );

  if (!status?.enabled || pathname?.startsWith("/checkout")) {
    return null;
  }

  return (
    <>
      {!isOpen ? (
        <button
          ref={launcherRef}
          type="button"
          className={`vekara-chat-launcher${stickyCartVisible ? " vekara-chat-launcher--sticky-offset" : ""}`}
          onClick={() => void handleOpen()}
          aria-label="Ask Vekara AI Assistant"
          data-testid="chat-launcher"
        >
          <MessageSquare size={18} aria-hidden="true" />
          <span>Ask Vekara</span>
        </button>
      ) : (
        <LazyChatPanel
          status={status}
          initialMessages={history}
          onClose={handleClose}
          onMessagesCleared={() => setHistory([])}
          onMessagesChange={handleMessagesChange}
        />
      )}
    </>
  );
}
