"use client";

import Link from "next/link";
import { ArrowLeft, ExternalLink, Plus, RefreshCw, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState, useTransition } from "react";
import { startRealtimeSubscription } from "@/lib/supabase/realtime";
import {
  deleteChatFaqAction,
  getAdminChatSnapshotAction,
  saveChatFaqAction,
} from "@/app/(admin)/admin/chat/actions";
import { buildWhatsAppHandoffUrl } from "@/modules/chat/escalation";
import type {
  AdminHandoffQueueItem,
  AdminQuestionLogItem,
  ChatFaqRecord,
  ChatUsageDailyRecord,
} from "@/modules/chat/repo";

interface AdminChatDashboardProps {
  initialUsage: ChatUsageDailyRecord;
  initialHandoffs: AdminHandoffQueueItem[];
  initialQuestions: AdminQuestionLogItem[];
  initialFaqs: ChatFaqRecord[];
  whatsappUrl: string;
}

export function AdminChatDashboard({
  initialUsage,
  initialHandoffs,
  initialQuestions,
  initialFaqs,
  whatsappUrl,
}: AdminChatDashboardProps) {
  const [usage, setUsage] = useState(initialUsage);
  const [handoffs, setHandoffs] = useState(initialHandoffs);
  const [questions, setQuestions] = useState(initialQuestions);
  const [faqs, setFaqs] = useState(initialFaqs);
  const [fallbackOnly, setFallbackOnly] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [questionText, setQuestionText] = useState("");
  const [answerText, setAnswerText] = useState("");
  const [keywordsText, setKeywordsText] = useState("");
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);

  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const refreshSnapshot = useCallback(async () => {
    try {
      const next = await getAdminChatSnapshotAction();
      setUsage(next.usage);
      setHandoffs(next.handoffs);
      setQuestions(next.questions);
      setFaqs(next.faqs);
    } catch {
      // Retain last loaded snapshot on transient failure.
    }
  }, []);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible" && navigator.onLine) void refreshSnapshot();
    };
    const refreshInterval = window.setInterval(refreshWhenVisible, 15_000);
    document.addEventListener("visibilitychange", refreshWhenVisible);
    let stopRealtime: (() => void) | undefined;
    try {
      stopRealtime = startRealtimeSubscription(
        "admin-chat-sessions",
        (channel) =>
          channel.on(
            "postgres_changes",
            { event: "*", schema: "public", table: "chat_sessions" },
            () => {
              void refreshSnapshot();
            },
          ),
        { authScope: "admin" },
      );
    } catch {
      // The authenticated snapshot refresh remains available without Realtime.
    }
    return () => {
      window.clearInterval(refreshInterval);
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      stopRealtime?.();
    };
  }, [refreshSnapshot]);

  function resetForm() {
    setEditingId(null);
    setQuestionText("");
    setAnswerText("");
    setKeywordsText("");
    setSortOrder(faqs.length * 10);
    setIsActive(true);
  }

  function startEdit(faq: ChatFaqRecord) {
    setEditingId(faq.id);
    setQuestionText(faq.question);
    setAnswerText(faq.answer);
    setKeywordsText(faq.keywords.join(", "));
    setSortOrder(faq.sort_order);
    setIsActive(faq.is_active);
    setNotice(null);
    setErrorMsg(null);
  }

  function handleSaveFaq(event: React.FormEvent) {
    event.preventDefault();
    setNotice(null);
    setErrorMsg(null);

    const keywords = keywordsText
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);

    startTransition(async () => {
      try {
        await saveChatFaqAction({
          id: editingId ?? undefined,
          question: questionText,
          answer: answerText,
          keywords,
          is_active: isActive,
          sort_order: Number(sortOrder),
        });
        await refreshSnapshot();
        resetForm();
        setNotice("FAQ saved.");
      } catch (err) {
        setErrorMsg(err instanceof Error ? err.message : "Could not save FAQ.");
      }
    });
  }

  function handleToggleActive(faq: ChatFaqRecord) {
    startTransition(async () => {
      await saveChatFaqAction({
        id: faq.id,
        question: faq.question,
        answer: faq.answer,
        keywords: faq.keywords,
        is_active: !faq.is_active,
        sort_order: faq.sort_order,
      });
      await refreshSnapshot();
    });
  }

  function handleDeleteFaq(id: string) {
    startTransition(async () => {
      await deleteChatFaqAction(id);
      if (editingId === id) resetForm();
      await refreshSnapshot();
    });
  }

  const visibleQuestions = fallbackOnly
    ? questions.filter((item) => item.source === "fallback")
    : questions;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-5">
        <div>
          <Link
            href="/admin"
            className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-neutral-600 hover:text-neutral-900"
          >
            <ArrowLeft size={14} aria-hidden="true" />
            <span>Back to Admin Console</span>
          </Link>
          <h1 className="text-2xl font-bold text-neutral-900">Vekara AI Chat Operations</h1>
          <p className="text-sm text-neutral-600">
            Daily usage, live WhatsApp handoff queue, masked customer questions, and owner FAQ entries.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void refreshSnapshot()}
          className="inline-flex items-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-800 hover:bg-neutral-50"
        >
          <RefreshCw size={14} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </header>

      {/* Usage Today */}
      <section aria-labelledby="chat-usage-heading" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <h2 id="chat-usage-heading" className="sr-only">
          Usage today
        </h2>
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">AI Calls Today</p>
          <p className="mt-2 text-3xl font-bold" style={{ color: "var(--brand-navy)" }}>
            {usage.ai_calls}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Input Tokens Today</p>
          <p className="mt-2 text-3xl font-bold" style={{ color: "var(--brand-navy)" }}>
            {usage.input_tokens.toLocaleString("en-IN")}
          </p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Output Tokens Today</p>
          <p className="mt-2 text-3xl font-bold" style={{ color: "var(--brand-navy)" }}>
            {usage.output_tokens.toLocaleString("en-IN")}
          </p>
        </div>
      </section>

      {/* Handoff Queue */}
      <section aria-labelledby="chat-handoff-heading" className="rounded-xl border border-neutral-200 bg-white p-6">
        <h2 id="chat-handoff-heading" className="text-lg font-semibold text-neutral-900">
          WhatsApp Handoff Queue ({handoffs.length})
        </h2>
        <p className="mt-1 text-xs text-neutral-500">
          Masked customer questions from sessions escalated to WhatsApp. Updated live via Realtime.
        </p>

        {handoffs.length === 0 ? (
          <p className="mt-4 text-sm text-neutral-500">No active handed-off sessions.</p>
        ) : (
          <ul className="mt-4 divide-y divide-neutral-200">
            {handoffs.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-neutral-900">{item.last_question}</p>
                  <p className="text-xs text-neutral-500">
                    Messages: {item.message_count} · Updated{" "}
                    {new Date(item.last_active_at).toLocaleString("en-IN")}
                  </p>
                </div>
                <a
                  href={buildWhatsAppHandoffUrl(whatsappUrl, item.last_question)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold"
                  style={{ borderColor: "var(--brand-navy)", color: "var(--brand-navy)" }}
                >
                  <span>Open WhatsApp</span>
                  <ExternalLink size={13} aria-hidden="true" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* FAQ Editor */}
      <section aria-labelledby="chat-faq-heading" className="rounded-xl border border-neutral-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="chat-faq-heading" className="text-lg font-semibold text-neutral-900">
              Owner Approved FAQs ({faqs.length})
            </h2>
            <p className="text-xs text-neutral-500">
              Answers entered here ground AI replies directly. Use keywords to improve question matching.
            </p>
          </div>
          {editingId ? (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 rounded-lg border border-neutral-300 px-3 py-1.5 text-xs font-semibold text-neutral-700"
            >
              <Plus size={14} aria-hidden="true" />
              <span>New FAQ</span>
            </button>
          ) : null}
        </div>

        <form onSubmit={handleSaveFaq} className="mt-4 space-y-3 rounded-lg bg-neutral-50 p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="sm:col-span-2 block text-xs font-medium text-neutral-700">
              <span>Question (3–200 chars)</span>
              <input
                type="text"
                required
                minLength={3}
                maxLength={200}
                value={questionText}
                onChange={(event) => setQuestionText(event.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900"
                placeholder="Do you offer alteration at the Udumalpet showroom?"
              />
            </label>

            <label className="block text-xs font-medium text-neutral-700">
              <span>Sort Order</span>
              <input
                type="number"
                value={sortOrder}
                onChange={(event) => setSortOrder(Number(event.target.value))}
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900"
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-neutral-700">
            <span>Approved Answer (3–1200 chars)</span>
            <textarea
              required
              minLength={3}
              maxLength={1200}
              rows={3}
              value={answerText}
              onChange={(event) => setAnswerText(event.target.value)}
              className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900"
              placeholder="Write verified facts only..."
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-neutral-700">
              <span>Keywords (comma-separated)</span>
              <input
                type="text"
                value={keywordsText}
                onChange={(event) => setKeywordsText(event.target.value)}
                className="mt-1 w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900"
                placeholder="alteration, sleeve, trouser length"
              />
            </label>

            <label className="flex items-center gap-2 pt-5 text-xs font-medium text-neutral-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)}
                className="h-4 w-4 rounded border-neutral-300"
              />
              <span>Active for AI grounding</span>
            </label>
          </div>

          {errorMsg ? <p className="text-xs font-medium text-red-700">{errorMsg}</p> : null}
          {notice ? <p className="text-xs font-medium text-emerald-700">{notice}</p> : null}

          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
            style={{ background: "var(--brand-navy)" }}
          >
            {editingId ? "Update FAQ" : "Add FAQ"}
          </button>
        </form>

        <ul className="mt-5 divide-y divide-neutral-200">
          {faqs.map((faq) => (
            <li key={faq.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-neutral-100 px-2 py-0.5 text-[11px] font-semibold text-neutral-700">
                    #{faq.sort_order}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                      faq.is_active ? "bg-emerald-50 text-emerald-700" : "bg-neutral-100 text-neutral-500"
                    }`}
                  >
                    {faq.is_active ? "Active" : "Paused"}
                  </span>
                  <p className="text-sm font-semibold text-neutral-900">{faq.question}</p>
                </div>
                <p className="text-xs text-neutral-700 whitespace-pre-wrap">{faq.answer}</p>
                {faq.keywords.length > 0 ? (
                  <p className="text-[11px] text-neutral-500">Keywords: {faq.keywords.join(", ")}</p>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => startEdit(faq)}
                  className="rounded border border-neutral-300 px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                >
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleActive(faq)}
                  className="rounded border border-neutral-300 px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
                >
                  {faq.is_active ? "Pause" : "Activate"}
                </button>
                <button
                  type="button"
                  aria-label={`Delete FAQ ${faq.question}`}
                  onClick={() => handleDeleteFaq(faq.id)}
                  className="rounded border border-red-200 p-1.5 text-red-700 hover:bg-red-50"
                >
                  <Trash2 size={14} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Masked Questions Log */}
      <section aria-labelledby="chat-questions-heading" className="rounded-xl border border-neutral-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="chat-questions-heading" className="text-lg font-semibold text-neutral-900">
              Recent Customer Questions (Masked Only)
            </h2>
            <p className="text-xs text-neutral-500">
              Last 200 masked questions. Use Fallback Only to find gaps the AI could not answer.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setFallbackOnly((prev) => !prev)}
            className="rounded-lg border px-3 py-1.5 text-xs font-semibold"
            style={{
              borderColor: "var(--brand-navy)",
              background: fallbackOnly ? "var(--brand-navy)" : "var(--brand-white)",
              color: fallbackOnly ? "var(--brand-white)" : "var(--brand-navy)",
            }}
          >
            {fallbackOnly ? "Showing: Fallback Only" : "Filter: Fallback Only"}
          </button>
        </div>

        {visibleQuestions.length === 0 ? (
          <p className="mt-4 text-sm text-neutral-500">No matching questions recorded yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-neutral-200">
            {visibleQuestions.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span className="min-w-0 flex-1 text-neutral-900">{item.content}</span>
                <div className="flex items-center gap-2 text-xs text-neutral-500">
                  <span className="rounded bg-neutral-100 px-2 py-0.5 font-semibold text-neutral-700">
                    {item.source}
                  </span>
                  <span>{new Date(item.created_at).toLocaleString("en-IN")}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
