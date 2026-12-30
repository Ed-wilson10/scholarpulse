"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { afterSignup, type OnboardingStatus } from "@/lib/onboarding";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { authFetch, getSessionKey } from "@/lib/api";
import ProfileSection, { sections, type Section } from "@/components/profile/ProfileSection";
import {
  changesSince, draftFrom, fields, missingFields, validate, wasApplied,
  type Errors, type Field, type Profile,
} from "@/lib/student-profile";

export default function ProfileEditor({ next }: { next?: string }) {
  const [session, setSession] = useState<{ identity: string | null; revision: number }>();
  useEffect(() => {
    const sync = () => {
      const identity = getSessionKey();
      // Remount on login/logout, without putting a credential in React's key.
      setSession(previous => previous?.identity === identity
        ? previous
        : { identity, revision: (previous?.revision ?? 0) + 1 });
    };
    sync();
    window.addEventListener("sp-auth", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("sp-auth", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  if (session === undefined) return null;
  return (
    <div className="container-x max-w-4xl py-10">
      {!next && <Link href="/dashboard" className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--ink-soft)]">
        <ArrowLeft size={16} aria-hidden="true" /> Dashboard
      </Link>}
      <h1 className="section-title mt-4">{next ? "Set up your student profile" : "Student profile"}</h1>
      {session.identity ? <Editor key={session.revision} session={session.identity} next={next} /> : <SignIn next={next} />}
    </div>
  );
}

function SignIn({ next }: { next?: string }) {
  const login = `/login?next=${encodeURIComponent(next ? afterSignup(next) : "/dashboard/profile")}`;
  return <Link className="btn btn-primary mt-6" href={login}>Log in to edit your profile</Link>;
}

function Editor({ session, next }: { session: string; next?: string }) {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile & { onboarding_status?: OnboardingStatus }>();
  const [draft, setDraft] = useState(() => draftFrom({}));
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<"loading" | "failed" | "expired" | "ready" | "saving" | "saved">("loading");
  const [message, setMessage] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    async function load() {
      setState("loading");
      try {
        const response = await authFetch("/auth/me/", { signal: controller.signal, cache: "no-store" });
        if (response.status === 401) return setState("expired");
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!data.profile) throw new Error();
        if (controller.signal.aborted || getSessionKey() !== session) return;
        if (next && data.profile.onboarding_status === "completed") {
          router.replace(next);
          return;
        }
        setProfile(data.profile);
        setDraft(draftFrom(data.profile));
        setState("ready");
      } catch {
        if (!controller.signal.aborted) setState("failed");
      }
    }
    load();
    return () => controller.abort();
  }, [attempt, next, router, session]);

  if (state === "expired") return <SignIn next={next} />;
  if (state === "failed") return (
    <div role="alert" className="mt-6">
      <p>We couldn’t load your profile.</p>
      <button className="btn btn-ghost mt-3" onClick={() => setAttempt(attempt + 1)}>Try again</button>
    </div>
  );
  if (!profile || state === "loading") return <p role="status">Loading profile…</p>;

  const saved = draftFrom(profile);
  const changes = changesSince(saved, draft);
  const dirty = Object.keys(changes).length > 0;
  const busy = state === "saving";
  const completion = profile.completion_percentage;
  const missing = missingFields(profile);
  const editable = typeof completion === "number" && completion >= 0 && completion <= 100;

  function showErrors(next: Errors) {
    setErrors(next);
    const first = Object.keys(next)[0];
    if (first) requestAnimationFrame(() => document.getElementById(first)?.focus());
  }

  async function save(status?: "completed" | "skipped") {
    if (!editable || busy || (!dirty && !status) || getSessionKey() !== session) return;
    const edits = status === "skipped" ? {} : changes;
    const invalid = status === "skipped" ? {} : validate(draft);
    if (Object.keys(invalid).length) return showErrors(invalid);
    setState("saving");
    setMessage("");
    try {
      const response = await authFetch("/auth/me/", {
        method: "PATCH", body: JSON.stringify({ profile: { ...edits, onboarding_status: status } }),
      });
      if (response.status === 401) return setState("expired");
      const body = await response.json();
      if (getSessionKey() !== session) return;
      if (response.status === 400) {
        const details = body.profile ?? body;
        const next: Errors = {};
        for (const key of Object.keys(fields) as Field[]) {
          const error = details[key];
          if (error) next[key] = String(Array.isArray(error) ? error[0] : error);
        }
        showErrors(next);
        setMessage(Object.keys(next).length ? "Check the highlighted fields." : "Check your details and try again.");
        return setState("ready");
      }
      if (!response.ok || !body.profile || !wasApplied(body.profile, edits)) throw new Error();
      if (status && next) {
        if (body.profile.onboarding_status !== status) throw new Error();
        router.replace(next);
        return;
      }
      setErrors({});
      setProfile(body.profile);
      setDraft(draftFrom(body.profile));
      setState("saved");
    } catch {
      setMessage("We couldn’t confirm your changes. Your edits are still here. Try saving again.");
      setState("ready");
    }
  }

  return (
    <form onSubmit={(event: FormEvent) => { event.preventDefault(); save(); }} className="mt-5 space-y-5">
      {next && (
        <div className="space-y-3">
          <p>Tell us what you study and where you’d like to study. Your answers help us suggest scholarships.</p>
          <p className="text-sm text-[var(--ink-soft)]">
            All fields are optional. Save your progress as you go, or skip and come back from your dashboard.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={busy || !editable} className="btn btn-ghost btn-sm"
              onClick={() => save("skipped")}>Skip for now</button>
            {dirty && <span className="text-sm">Skipping discards unsaved edits.</span>}
          </div>
        </div>
      )}
      {editable ? (
        <div className="card p-5">
          <div role="status" className="flex justify-between font-semibold">
            <label htmlFor="completion">Profile completion</label>
            <span>{completion}%</span>
          </div>
          <progress id="completion" className="mt-3 block h-2 w-full accent-[var(--cobalt)]" max="100" value={completion} />
          {missing.length > 0 && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer">Missing from your saved profile ({missing.length})</summary>
              <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                {missing.map(key => (
                  <li key={key}><a className="underline" href={`#${key}`}>{fields[key]}</a></li>
                ))}
              </ul>
            </details>
          )}
        </div>
      ) : (
        <p role="status" className="rounded-xl bg-[var(--warning-tint)] p-4 text-[var(--warning)]">
          Preview only. Saving and completion tracking aren’t available yet. Edits will be lost when you leave.
        </p>
      )}
      <fieldset disabled={busy} className="min-w-0 space-y-5">
        {(Object.keys(sections) as Section[]).map(section => (
          <ProfileSection key={section} section={section} draft={draft} errors={errors}
            onChange={(key, value) => {
              setDraft({ ...draft, [key]: value });
              const next = { ...errors, [key]: undefined };
              if (key === "gpa" || key === "grading_scale") {
                delete next.gpa;
                delete next.grading_scale;
              }
              setErrors(next);
              setMessage("");
              setState("ready");
            }} />
        ))}
      </fieldset>
      {message && <p role="alert" className="text-[var(--danger)]">{message}</p>}
      {state === "saved" && (
        <p role="status" className="text-[var(--success)]">Changes saved. {!next && <Link className="underline" href="/dashboard">View dashboard</Link>}</p>
      )}
      <div className="flex flex-wrap gap-3 pb-16">
        <button className={next ? "btn btn-ghost" : "btn btn-primary"} disabled={!editable || !dirty || busy}>
          {busy && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
          {busy ? "Saving…" : next ? "Save progress" : "Save changes"}
        </button>
        {next ? (
          <button type="button" className="btn btn-primary" disabled={!editable || busy}
            onClick={() => save("completed")}>Save and finish</button>
        ) : <button type="button" className="btn btn-ghost" disabled={busy || !dirty} onClick={() => {
          setDraft(saved);
          setErrors({});
          setMessage("");
          setState("ready");
        }}>Discard edits</button>}
      </div>
    </form>
  );
}
