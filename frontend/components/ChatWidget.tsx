"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowUp,
  ArrowUpRight,
  CalendarClock,
  Check,
  Copy,
  FileText,
  GraduationCap,
  Maximize2,
  Minimize2,
  RotateCcw,
  Users,
  X,
  type LucideIcon,
} from "lucide-react";
import { postChat } from "@/lib/api";
import type { ChatMatch, ChatResponse } from "@/lib/types";
import Markdown, { toPlainText } from "./chat/Markdown";
import MatchCard from "./chat/MatchCard";

type Msg = {
  id: string;
  role: "bot" | "user";
  text: string;
  ts: number;
  matches?: ChatMatch[];
  suggestions?: string[];
};

const STORAGE_KEY = "sp-pulse-chat-v2";
const MAX_CHARS = 500;
const VISIBLE_MATCHES = 3;

const STARTERS: { icon: LucideIcon; title: string; question: string }[] = [
  { icon: GraduationCap, title: "Masters scholarships", question: "What scholarships are open for masters?" },
  { icon: FileText, title: "Documents for DAAD", question: "What documents do I need for DAAD?" },
  { icon: CalendarClock, title: "Upcoming deadlines", question: "Show upcoming deadlines" },
  { icon: Users, title: "For Level 300", question: "Any opportunities for level 300 students?" },
];

const uid = () => Math.random().toString(36).slice(2, 10);
const timeOf = (ts: number) => new Date(ts).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });

/** Pulse brand mark: a small pulse line, matching the site logo. */
function PulseMark({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M2.5 12.5h4l2-5 3.5 10 2.5-7 1.5 2h5.5"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function BotAvatar() {
  return (
    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[var(--cobalt)] text-white">
      <PulseMark size={15} />
    </span>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(toPlainText(text));
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          /* clipboard unavailable: ignore */
        }
      }}
      className="icon-btn !h-7 !w-7"
      aria-label={copied ? "Copied" : "Copy answer"}
      title={copied ? "Copied" : "Copy"}
    >
      {copied ? <Check size={14} className="text-[var(--success)]" /> : <Copy size={14} />}
    </button>
  );
}

function Matches({ matches, onNavigate }: { matches: ChatMatch[]; onNavigate: () => void }) {
  const [showAll, setShowAll] = useState(false);
  const visible = showAll ? matches : matches.slice(0, VISIBLE_MATCHES);
  const hidden = matches.length - visible.length;
  return (
    <div className="mt-3 space-y-1.5">
      {visible.map((m) => (
        <MatchCard key={m.slug} match={m} onNavigate={onNavigate} />
      ))}
      {(hidden > 0 || matches.length > 1) && (
        <div className="flex items-center justify-between gap-2 pt-0.5">
          {hidden > 0 ? (
            <button onClick={() => setShowAll(true)} className="btn btn-quiet btn-sm !px-2 !text-[13px]">
              Show {hidden} more
            </button>
          ) : (
            <span />
          )}
          {matches.length > 1 && (
            <Link
              href="/opportunities"
              onClick={onNavigate}
              className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--cobalt)] hover:underline"
            >
              View all on site <ArrowUpRight size={13} aria-hidden="true" />
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

export default function ChatWidget() {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const busyRef = useRef(false);
  const panelRef = useRef<HTMLElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);

  // Restore the conversation for this browser tab.
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          setMessages(parsed.filter((m): m is Msg =>
            m !== null && typeof m === "object" &&
            typeof m.id === "string" && typeof m.text === "string" &&
            (m.role === "bot" || m.role === "user") && typeof m.ts === "number" &&
            (m.matches === undefined || (Array.isArray(m.matches) && m.matches.every(
              (match: ChatMatch) => match && typeof match.slug === "string" &&
                typeof match.title === "string" && typeof match.kind === "string"
            ))) &&
            (m.suggestions === undefined || (Array.isArray(m.suggestions) &&
              m.suggestions.every((suggestion: unknown) => typeof suggestion === "string")))
          ).slice(-40));
        }
      }
    } catch {
      /* ignore corrupt storage */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      /* storage full or disabled */
    }
  }, [messages, hydrated]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, open, busy, failed]);

  useEffect(() => {
    if (open) {
      const t = setTimeout(() => inputRef.current?.focus(), 50);
      return () => clearTimeout(t);
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const isModal = () => expanded || window.matchMedia("(max-width: 639px)").matches;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setOpen(false);
      }
      if (e.key === "Tab" && isModal()) {
        const targets = [...(panelRef.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), a[href], textarea:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex="0"]'
        ) ?? [])].filter((el) => el.getClientRects().length > 0);
        const first = targets[0];
        const last = targets[targets.length - 1];
        if (!first || !last) return;
        if (!panelRef.current?.contains(document.activeElement) ||
            (e.shiftKey && document.activeElement === first) ||
            (!e.shiftKey && document.activeElement === last)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        }
      }
    };
    const query = window.matchMedia("(max-width: 639px)");
    const originalOverflow = document.body.style.overflow;
    const syncModal = () => {
      panelRef.current?.setAttribute("aria-modal", String(isModal()));
      document.body.style.overflow = isModal() ? "hidden" : originalOverflow;
    };
    syncModal();
    query.addEventListener("change", syncModal);
    document.addEventListener("keydown", onKey);
    return () => {
      query.removeEventListener("change", syncModal);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = originalOverflow;
      (previousFocus?.isConnected ? previousFocus : launcherRef.current)?.focus();
    };
  }, [open, expanded]);

  // Grow the textarea with its content.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 140)}px`;
  }, [input]);

  const ask = useCallback(async (raw: string, { retry = false } = {}) => {
    const text = raw.trim().slice(0, MAX_CHARS);
    if (!text || busyRef.current) return;
    busyRef.current = true;
    setFailed(null);
    if (!retry) {
      setInput("");
      setMessages((m) => [...m, { id: uid(), role: "user", text, ts: Date.now() }]);
    }
    setBusy(true);
    try {
      const data: ChatResponse = await postChat(text);
      setMessages((m) => [
        ...m,
        {
          id: uid(),
          role: "bot",
          text: data.answer,
          ts: Date.now(),
          matches: data.matches,
          suggestions: data.suggestions,
        },
      ]);
    } catch {
      setFailed(text);
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, []);

  // Other components (e.g. "Ask Pulse" buttons) can open the chat with a question.
  useEffect(() => {
    function handler(event: Event) {
      const detail = (event as CustomEvent<{ question?: string }>).detail;
      setOpen(true);
      if (detail?.question) ask(detail.question);
    }
    window.addEventListener("sp-ask", handler);
    return () => window.removeEventListener("sp-ask", handler);
  }, [ask]);

  function newChat() {
    setMessages([]);
    setFailed(null);
    setInput("");
    inputRef.current?.focus();
  }

  const close = () => setOpen(false);
  const last = messages[messages.length - 1];
  const remaining = MAX_CHARS - input.length;

  return (
    <>
      {/* ---------- Launcher ---------- */}
      <button
        ref={launcherRef}
        onClick={() => setOpen((v) => !v)}
        className={`fixed bottom-5 right-5 z-50 h-14 items-center gap-2.5 rounded-full bg-[var(--ink)] text-white shadow-[0_12px_32px_rgba(11,18,32,0.28)] transition hover:bg-[#1d2738] ${
          open ? "hidden w-14 justify-center sm:flex" : "flex pl-4 pr-5"
        }`}
        aria-label={open ? "Close Pulse assistant" : "Open Pulse assistant"}
        aria-expanded={open}
        aria-controls="pulse-chat"
      >
        {open ? (
          <X size={22} />
        ) : (
          <>
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--cobalt)]">
              <PulseMark size={17} />
            </span>
            <span className="text-[15px] font-semibold">Ask Pulse</span>
          </>
        )}
      </button>

      {/* ---------- Backdrop (mobile always, desktop when expanded) ---------- */}
      {open && (
        <div
          onClick={() => (expanded ? setExpanded(false) : close())}
          className={`fixed inset-0 z-50 bg-[#0b1220]/35 backdrop-blur-[2px] ${expanded ? "" : "sm:hidden"}`}
          aria-hidden="true"
        />
      )}

      {/* ---------- Panel ---------- */}
      {open && (
        <section
          ref={panelRef}
          id="pulse-chat"
          role="dialog"
          aria-label="Pulse scholarship assistant"
          className={`panel-enter fixed z-50 flex flex-col overflow-hidden bg-[var(--paper)] shadow-[0_24px_70px_rgba(11,18,32,0.28)] inset-0 sm:rounded-[18px] sm:border sm:border-[var(--line)] ${
            expanded
              ? "sm:inset-0 sm:m-auto sm:h-[min(820px,calc(100vh-48px))] sm:w-[min(760px,calc(100vw-48px))]"
              : "sm:inset-auto sm:bottom-[88px] sm:right-5 sm:h-[min(660px,calc(100vh-120px))] sm:w-[420px]"
          }`}
        >
          {/* Header */}
          <header className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-3">
            <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-[var(--cobalt)] text-white">
              <PulseMark size={19} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-bold leading-tight">Pulse</p>
              <p className="flex items-center gap-1.5 text-[12.5px] text-[var(--muted)]">
                <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" aria-hidden="true" />
                Scholarship assistant · live database
              </p>
            </div>
            {messages.length > 0 && (
              <button onClick={newChat} disabled={busy} className="icon-btn disabled:opacity-50" aria-label="Start a new chat" title="New chat">
                <RotateCcw size={17} />
              </button>
            )}
            <button
              onClick={() => setExpanded((v) => !v)}
              className="icon-btn hidden sm:inline-grid"
              aria-label={expanded ? "Shrink chat" : "Expand chat"}
              title={expanded ? "Shrink" : "Expand"}
            >
              {expanded ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
            </button>
            <button onClick={close} className="icon-btn" aria-label="Close chat" title="Close (Esc)">
              <X size={19} />
            </button>
          </header>

          {/* Conversation */}
          <div
            ref={scrollRef}
            role="log"
            aria-live="polite"
            className="chat-scroll flex-1 overflow-y-auto px-4 py-5"
          >
            <div className={`mx-auto ${expanded ? "max-w-[640px]" : ""}`}>
              {messages.length === 0 && !busy && (
                <div className="pb-2 pt-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-[var(--cobalt)] text-white">
                    <PulseMark size={22} />
                  </span>
                  <h2 className="mt-4 text-[20px] font-bold tracking-tight">How can I help with your applications?</h2>
                  <p className="mt-1.5 text-[14.5px] leading-relaxed text-[var(--ink-soft)]">
                    I search the live ScholarPulse database for open programs, required documents, deadlines and
                    eligibility.
                  </p>
                  <div className="mt-5 grid grid-cols-2 gap-2">
                    {STARTERS.map(({ icon: Icon, title, question }) => (
                      <button
                        key={title}
                        onClick={() => ask(question)}
                        className="group rounded-xl border border-[var(--line)] bg-white p-3 text-left transition hover:border-[var(--cobalt)]/40 hover:bg-[var(--cobalt-tint)]/40"
                      >
                        <Icon size={17} className="text-[var(--cobalt)]" aria-hidden="true" />
                        <span className="mt-2 block text-[14px] font-semibold leading-snug">{title}</span>
                        <span className="mt-0.5 line-clamp-2 block text-[12.5px] leading-snug text-[var(--muted)]">
                          {question}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-5">
                {messages.map((m) =>
                  m.role === "user" ? (
                    <div key={m.id} className="group flex flex-col items-end">
                      <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-[var(--cobalt)] px-3.5 py-2.5 text-[14.5px] leading-relaxed text-white">
                        {m.text}
                      </p>
                      <time className="mt-1 text-[11.5px] text-[var(--muted)] opacity-0 transition group-hover:opacity-100">
                        {timeOf(m.ts)}
                      </time>
                    </div>
                  ) : (
                    <div key={m.id} className="group flex gap-3">
                      <BotAvatar />
                      <div className="min-w-0 flex-1 pt-0.5">
                        <div className="text-[14.5px] leading-relaxed text-[var(--ink-soft)]">
                          <Markdown text={m.text} />
                        </div>

                        {!!m.matches?.length && <Matches matches={m.matches} onNavigate={close} />}

                        <div className="mt-1.5 flex items-center gap-1 opacity-0 transition focus-within:opacity-100 group-hover:opacity-100">
                          <CopyButton text={m.text} />
                          <time className="text-[11.5px] text-[var(--muted)]">{timeOf(m.ts)}</time>
                        </div>

                        {m === last && !busy && !failed && !!m.suggestions?.length && (
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {m.suggestions.map((s) => (
                              <button
                                key={s}
                                onClick={() => ask(s)}
                                className="rounded-full border border-[var(--line-strong)] bg-white px-3 py-1.5 text-[13px] font-medium text-[var(--ink)] transition hover:border-[var(--cobalt)] hover:text-[var(--cobalt)]"
                              >
                                {s}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )
                )}

                {busy && (
                  <div className="flex items-center gap-3" aria-label="Pulse is searching">
                    <BotAvatar />
                    <span className="shimmer-text text-[14px] font-medium">Searching the database…</span>
                  </div>
                )}

                {failed && !busy && (
                  <div
                    role="alert"
                    className="flex items-center gap-3 rounded-xl border border-[var(--danger)]/20 bg-[var(--danger-tint)] px-3.5 py-3"
                  >
                    <AlertCircle size={18} className="shrink-0 text-[var(--danger)]" aria-hidden="true" />
                    <p className="flex-1 text-[14px] text-[var(--danger)]">
                      Couldn&apos;t reach the scholarship database.
                    </p>
                    <button
                      onClick={() => ask(failed, { retry: true })}
                      className="btn btn-sm border-[var(--danger)]/25 bg-white !py-1.5 text-[var(--danger)] hover:bg-white/70"
                    >
                      <RotateCcw size={14} aria-hidden="true" />
                      Retry
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
            className="border-t border-[var(--line)] bg-white px-3 pb-3 pt-3"
          >
            <div className={`mx-auto ${expanded ? "max-w-[640px]" : ""}`}>
              <div className="flex items-end gap-2 rounded-[14px] border border-[var(--line-strong)] bg-white p-1.5 pl-3.5 transition focus-within:border-[var(--cobalt)] focus-within:shadow-[0_0_0_3px_rgba(35,80,255,0.12)]">
                <textarea
                  ref={inputRef}
                  rows={1}
                  value={input}
                  maxLength={MAX_CHARS}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      ask(input);
                    }
                  }}
                  placeholder="Ask about documents, deadlines, eligibility…"
                  aria-label="Message Pulse"
                  className="max-h-[140px] min-h-[36px] flex-1 resize-none bg-transparent py-2 text-[14.5px] leading-snug outline-none placeholder:text-[var(--muted)] focus-visible:outline-none"
                />
                <button
                  type="submit"
                  disabled={busy || !input.trim()}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-[var(--cobalt)] text-white transition hover:bg-[var(--cobalt-deep)] disabled:bg-[rgba(11,18,32,0.12)] disabled:text-[var(--muted)]"
                  aria-label="Send message"
                >
                  <ArrowUp size={18} strokeWidth={2.4} />
                </button>
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 px-1 text-[11.5px] text-[var(--muted)]">
                <span>Scholarships only. Always verify on the official page.</span>
                {remaining <= 100 ? (
                  <span className={remaining <= 20 ? "text-[var(--danger)]" : ""}>{remaining} left</span>
                ) : (
                  <span className="hidden sm:inline">
                    <kbd className="font-sans font-semibold">Enter</kbd> to send ·{" "}
                    <kbd className="font-sans font-semibold">Shift+Enter</kbd> new line
                  </span>
                )}
              </div>
            </div>
          </form>
        </section>
      )}
    </>
  );
}
