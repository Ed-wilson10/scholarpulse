"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { googleSignIn, setTokens } from "@/lib/api";
import { googleDestination } from "@/lib/auth-navigation";

type GoogleIdentity = {
  initialize: (options: {
    client_id: string; callback: (result: { credential?: string }) => void;
    auto_select: boolean; ux_mode: "popup";
  }) => void;
  renderButton: (element: HTMLElement, options: {
    type: "standard"; theme: "outline"; size: "large"; text: "continue_with"; width: number;
  }) => void;
  disableAutoSelect: () => void;
};
declare global {
  interface Window { google?: { accounts: { id: GoogleIdentity } } }
}

let library: Promise<GoogleIdentity> | null = null;
function loadGoogle(): Promise<GoogleIdentity> {
  if (window.google?.accounts.id) return Promise.resolve(window.google.accounts.id);
  if (library) return library;
  library = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    let settled = false;
    const timer = window.setTimeout(() => fail(), 15000);
    const fail = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      script.remove();
      library = null;
      reject(new Error("Google couldn't load. Check your connection and try again, or use your password."));
    };
    script.onerror = fail;
    script.onload = () => {
      if (settled) return;
      const identity = window.google?.accounts.id;
      if (!identity) return fail();
      settled = true;
      window.clearTimeout(timer);
      resolve(identity);
    };
    document.head.appendChild(script);
  });
  return library;
}

export default function GoogleSignIn({ next = "/dashboard" }: { next?: string }) {
  const router = useRouter();
  const host = useRef<HTMLDivElement>(null);
  const active = useRef(false);
  const submitting = useRef(false);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "busy" | "failed">("loading");
  const [error, setError] = useState("");
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim();

  useEffect(() => {
    active.current = true;
    let alive = true;
    if (!clientId) return () => { active.current = false; };
    setState("loading");
    setError("");
    loadGoogle().then(identity => {
      if (!alive || !host.current) return;
      identity.initialize({
        client_id: clientId, auto_select: false, ux_mode: "popup",
        callback: async ({ credential }) => {
          if (!alive || !active.current || submitting.current) return;
          if (!credential) {
            setError("Google sign-in was cancelled. Try again or use your password.");
            return;
          }
          submitting.current = true;
          setState("busy");
          setError("");
          try {
            const data = await googleSignIn(credential);
            if (!alive || !active.current) return;
            setTokens(data.access, data.refresh);
            router.replace(googleDestination(next, data.is_new_user, data.onboarding_status));
            router.refresh();
          } catch (reason) {
            if (alive) {
              setError(reason instanceof Error ? reason.message : "Google sign-in failed. Please try again.");
              setState("ready");
            }
          } finally { submitting.current = false; }
        },
      });
      host.current.replaceChildren();
      identity.renderButton(host.current, {
        type: "standard", theme: "outline", size: "large", text: "continue_with",
        width: Math.max(200, Math.min(350, host.current.clientWidth)),
      });
      setState("ready");
    }).catch(reason => {
      if (alive) { setError(reason.message); setState("failed"); }
    });
    return () => {
      alive = false;
      active.current = false;
      host.current?.replaceChildren();
    };
  }, [clientId, next, attempt, router]);

  return <section aria-label="Google sign-in" className="mb-5">
    {clientId ? <>
      <div ref={host} aria-busy={state === "busy"} inert={state === "busy"} className="min-h-11" />
      {state === "loading" && <p role="status" className="text-sm">Loading Google sign-in…</p>}
      {state === "busy" && <p role="status" className="text-sm">Signing in…</p>}
      {state === "ready" && <p className="mt-2 text-xs text-[var(--muted)]">
        Closed the Google window? Select Continue with Google again, or use your password.
      </p>}
      {error && <p role="alert" className="mt-2 text-sm text-[var(--danger)]">{error}</p>}
      {state === "failed" && <button type="button" className="btn btn-ghost mt-2"
        onClick={() => setAttempt(value => value + 1)}>Retry Google sign-in</button>}
    </> : <>
      <button type="button" disabled className="btn btn-ghost w-full">Continue with Google</button>
      <p role="status" className="mt-2 text-sm text-[var(--muted)]">
        Google sign-in isn't configured yet. Use your email and password below.
      </p>
    </>}
    <p className="mt-5 text-center text-xs text-[var(--muted)]">Or continue with email</p>
  </section>;
}
