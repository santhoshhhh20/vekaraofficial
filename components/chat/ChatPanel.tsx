"use client";

import Link from "next/link";
import { Send, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ChatHistoryMessage, ChatPublicStatus } from "@/modules/chat/schemas";

const QUICK_REPLIES = [
  "Store address",
  "Delivery",
  "Returns",
  "Find my size",
  "Talk on WhatsApp",
] as const;

export interface UiChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  handoffUrl?: string;
}

interface ChatPanelProps {
  status: ChatPublicStatus;
  initialMessages: ChatHistoryMessage[];
  onClose: () => void;
  onMessagesCleared: () => void;
  onMessagesChange: (messages: UiChatMessage[]) => void;
}

function parseSseChunk(rawFrame: string): { event: string; data: string } | null {
  const lines = rawFrame.split(/\r?\n/);
  let event = "message";
  const dataLines: string[] = [];

  for (const line of lines) {
    if (line.startsWith("event:")) {
      event = line.slice(6).trim();
    } else if (line.startsWith("data:")) {
      dataLines.push(line.slice(5).trim());
    }
  }

  if (dataLines.length === 0) return null;
  return { event, data: dataLines.join("\n") };
}

export function ChatPanel({
  status,
  initialMessages,
  onClose,
  onMessagesCleared,
  onMessagesChange,
}: ChatPanelProps) {
  const [messages, setMessages] = useState<UiChatMessage[]>(() =>
    initialMessages.map((msg) => ({
      id: msg.id,
      role: msg.role,
      content: msg.content,
      handoffUrl: msg.handoff ? status.whatsappUrl : undefined,
    })),
  );
  const [draft, setDraft] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [awaitingFirstToken, setAwaitingFirstToken] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [keyboardInset, setKeyboardInset] = useState(0);

  const panelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const seqRef = useRef(0);
  const streamTextRef = useRef("");

  useEffect(() => {
    onMessagesChange(messages);
  }, [messages, onMessagesChange]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    inputRef.current?.focus();
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "end" });
  }, [messages, awaitingFirstToken, reducedMotion]);

  // Adjust mobile bottom padding dynamically if software keyboard shrinks visualViewport.
  useEffect(() => {
    if (typeof window === "undefined" || !window.visualViewport) return;
    const vv = window.visualViewport;
    const updateInset = () => {
      if (window.innerWidth >= 640) {
        setKeyboardInset(0);
        return;
      }
      const delta = Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop));
      setKeyboardInset(delta);
    };
    updateInset();
    vv.addEventListener("resize", updateInset);
    vv.addEventListener("scroll", updateInset);
    return () => {
      vv.removeEventListener("resize", updateInset);
      vv.removeEventListener("scroll", updateInset);
    };
  }, []);

  // Keyboard handling: Escape closes panel, mobile sheet (<640px) traps focus inside dialog.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        abortRef.current?.abort();
        onClose();
        return;
      }

      if (event.key !== "Tab" || window.innerWidth >= 640 || !panelRef.current) {
        return;
      }

      const focusables = panelRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), a[href], textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (focusables.length === 0) return;

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  async function sendMessage(textToSend: string) {
    const trimmed = textToSend.trim();
    if (!trimmed || isStreaming) return;

    setErrorMessage(null);
    setDraft("");

    seqRef.current += 1;
    const seq = seqRef.current;
    const userMsgId = `u-${seq}`;
    const assistantTempId = `a-${seq}`;
    streamTextRef.current = "";

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", content: trimmed },
      { id: assistantTempId, role: "assistant", content: "" },
    ]);
    setIsStreaming(true);
    setAwaitingFirstToken(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(reducedMotion ? { "x-reduced-motion": "1" } : {}),
        },
        body: JSON.stringify({ message: trimmed }),
        signal: controller.signal,
      });

      if (!response.ok || !response.body) {
        let friendly = "Unable to respond right now. You can chat with us on WhatsApp.";
        if (response.status === 429) {
          friendly = "You are sending messages quickly. Please wait a minute and try again.";
        } else if (response.status === 400) {
          friendly = "Please check your message length and try again.";
        }
        setErrorMessage(friendly);
        setMessages((prev) =>
          prev.filter((item) => item.id !== assistantTempId),
        );
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const parsed = parseSseChunk(frame);
          if (!parsed) continue;

          let payload: Record<string, unknown> = {};
          try {
            payload = JSON.parse(parsed.data) as Record<string, unknown>;
          } catch {
            continue;
          }

          if (parsed.event === "token" && typeof payload.text === "string") {
            const chunkText = payload.text;
            setAwaitingFirstToken(false);
            streamTextRef.current += chunkText;
            const snapshotText = streamTextRef.current;
            setMessages((prev) =>
              prev.map((item) =>
                item.id === assistantTempId ? { ...item, content: snapshotText } : item,
              ),
            );
          } else if (parsed.event === "handoff" && typeof payload.url === "string") {
            const url = payload.url;
            setMessages((prev) =>
              prev.map((item) =>
                item.id === assistantTempId ? { ...item, handoffUrl: url } : item,
              ),
            );
          } else if (parsed.event === "error") {
            setAwaitingFirstToken(false);
            setErrorMessage(
              typeof payload.message === "string"
                ? payload.message
                : "Something went wrong. Try WhatsApp for direct support.",
            );
          } else if (parsed.event === "done") {
            setAwaitingFirstToken(false);
            const serverId = typeof payload.messageId === "string" ? payload.messageId : assistantTempId;
            setMessages((prev) =>
              prev.map((item) =>
                item.id === assistantTempId ? { ...item, id: serverId } : item,
              ),
            );
            const completedText = streamTextRef.current.trim();
            if (completedText) {
              setLiveAnnouncement(completedText);
            }
          }
        }
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setErrorMessage("Connection lost. Please try again or reach us on WhatsApp.");
      }
      if (!streamTextRef.current) {
        setMessages((prev) => prev.filter((item) => item.id !== assistantTempId));
      }
    } finally {
      setAwaitingFirstToken(false);
      setIsStreaming(false);
      abortRef.current = null;
    }
  }

  async function handleClear() {
    abortRef.current?.abort();
    setErrorMessage(null);
    setMessages([]);
    onMessagesCleared();
    try {
      await fetch("/api/chat/clear", { method: "POST" });
    } catch {
      // Keep local state cleared even if offline.
    }
    inputRef.current?.focus();
  }

  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-modal="false"
      aria-label="Vekara AI Assistant"
      className="vekara-chat-panel"
      data-testid="chat-panel"
      style={keyboardInset > 0 ? { paddingBottom: `${keyboardInset}px` } : undefined}
    >
      <header className="vekara-chat-header">
        <div className="vekara-chat-title-group">
          <h2 className="vekara-chat-title">Vekara Assistant</h2>
          <span className="vekara-chat-ai-badge">AI</span>
        </div>

        <div className="vekara-chat-header-actions">
          <button
            type="button"
            className="vekara-chat-clear-btn"
            onClick={() => void handleClear()}
            aria-label="Clear chat"
          >
            Clear chat
          </button>
          <button
            type="button"
            className="vekara-chat-close-btn"
            onClick={() => {
              abortRef.current?.abort();
              onClose();
            }}
            aria-label="Close chat assistant"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
      </header>

      <div className="vekara-chat-disclosure">
        {status.disclosure}{" "}
        Chats are kept for 30 days to improve service.{" "}
        <Link href="/policies/privacy">Privacy policy</Link>.
      </div>

      <div className="vekara-chat-body">
        {messages.length === 0 ? (
          <>
            <div className="vekara-chat-row vekara-chat-row--assistant">
              <div className="vekara-chat-bubble vekara-chat-bubble--assistant">
                {status.welcome}
              </div>
            </div>

            <div className="vekara-chat-quick-replies" role="group" aria-label="Suggested topics">
              {QUICK_REPLIES.map((label) => (
                <button
                  key={label}
                  type="button"
                  className="vekara-chat-quick-btn"
                  onClick={() => void sendMessage(label)}
                  disabled={isStreaming}
                >
                  {label}
                </button>
              ))}
            </div>
          </>
        ) : (
          messages.map((msg) => {
            if (msg.role === "assistant" && !msg.content && awaitingFirstToken) {
              return null;
            }
            return (
              <div
                key={msg.id}
                className={`vekara-chat-row ${
                  msg.role === "user" ? "vekara-chat-row--user" : "vekara-chat-row--assistant"
                }`}
              >
                <div
                  className={`vekara-chat-bubble ${
                    msg.role === "user" ? "vekara-chat-bubble--user" : "vekara-chat-bubble--assistant"
                  }`}
                >
                  {msg.content}
                </div>
                {msg.role === "assistant" && msg.handoffUrl ? (
                  <div className="vekara-chat-handoff-card">
                    <p>Our Udumalpet showroom team can continue this directly with you on WhatsApp.</p>
                    <a
                      href={msg.handoffUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="vekara-chat-handoff-btn"
                    >
                      Chat on WhatsApp
                    </a>
                  </div>
                ) : null}
              </div>
            );
          })
        )}

        {awaitingFirstToken ? (
          <div className="vekara-chat-typing" role="status" aria-label="Assistant is typing">
            {reducedMotion ? (
              <span>Typing…</span>
            ) : (
              <>
                <span className="vekara-chat-dot" aria-hidden="true" />
                <span className="vekara-chat-dot" aria-hidden="true" />
                <span className="vekara-chat-dot" aria-hidden="true" />
              </>
            )}
          </div>
        ) : null}

        <div ref={endRef} />
      </div>

      <div className="vekara-sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {errorMessage ? (
        <div className="vekara-chat-error" role="alert">
          {errorMessage}
        </div>
      ) : null}

      <div className="vekara-chat-composer-wrap">
        <div className="vekara-chat-composer">
          <textarea
            ref={inputRef}
            className="vekara-chat-textarea"
            rows={1}
            maxLength={500}
            value={draft}
            placeholder="Ask about shirts, sizing, delivery..."
            aria-label="Message Vekara Assistant"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey) {
                event.preventDefault();
                void sendMessage(draft);
              }
            }}
          />
          <button
            type="button"
            className="vekara-chat-send-btn"
            disabled={isStreaming || !draft.trim()}
            onClick={() => void sendMessage(draft)}
            aria-label="Send message"
          >
            <Send size={17} aria-hidden="true" />
          </button>
        </div>

        <div className="vekara-chat-footer-bar">
          <a
            href={status.whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="vekara-chat-footer-wa"
          >
            Chat on WhatsApp
          </a>
          {draft.length > 400 ? (
            <span className="vekara-chat-counter">{draft.length}/500</span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
