"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { ArrowRight, Check, Loader2 } from "lucide-react";
import { subscribe } from "@/lib/api";

export default function NewsletterForm() {
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!email.includes("@")) {
      setState("error");
      return;
    }
    setState("loading");
    const ok = await subscribe(email);
    setState(ok ? "done" : "error");
    if (ok) setEmail("");
  }

  return (
    <form onSubmit={onSubmit} className="mt-4">
      <div className="flex gap-2">
        <input
          type="email"
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            setState("idle");
          }}
          placeholder="you@example.com"
          className="min-w-0 flex-1 rounded-[10px] border border-white/15 bg-white/[0.06] px-3.5 py-2.5 text-[15px] text-white outline-none transition placeholder:text-white/35 focus:border-white/40"
          aria-label="Email address"
        />
        <button
          type="submit"
          disabled={state === "loading"}
          className="btn btn-sm bg-white text-[var(--ink)] hover:bg-white/90"
          aria-label="Subscribe"
        >
          {state === "loading" ? (
            <Loader2 size={16} className="motion-safe:animate-spin" aria-hidden="true" />
          ) : (
            <>
              Subscribe
              <ArrowRight size={15} aria-hidden="true" />
            </>
          )}
        </button>
      </div>
      <p role="status" className="mt-2 min-h-[20px] text-[13px]">
        {state === "done" && (
          <span className="inline-flex items-center gap-1.5 text-emerald-300">
            <Check size={14} aria-hidden="true" /> You&apos;re on the list.
          </span>
        )}
        {state === "error" && <span className="text-orange-300">Enter a valid email address.</span>}
      </p>
    </form>
  );
}
