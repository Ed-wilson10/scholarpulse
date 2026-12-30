"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bookmark, CalendarClock, GraduationCap, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { authFetch, fetchAllOpportunities, fetchRecommendations, getToken } from "@/lib/api";
import { fields } from "@/lib/student-profile";
import OpportunityCard from "@/components/OpportunityCard";
import AskPulseButton from "@/components/AskPulseButton";
import EmptyState from "@/components/ui/EmptyState";
import StatTile from "@/components/ui/StatTile";
import Badge from "@/components/ui/Badge";
import type { Opportunity, Recommendations, User } from "@/lib/types";

export default function DashboardPage() {
  const [user, setUser] = useState<User | null>(null);
  const [ops, setOps] = useState<Opportunity[]>([]);
  const [loading, setLoading] = useState(true);
  const [loggedOut, setLoggedOut] = useState(false);
  const [error, setError] = useState("");
  const [matches, setMatches] = useState<Recommendations | null>(null);
  const [matchError, setMatchError] = useState("");
  const [matchRetrying, setMatchRetrying] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const loadGeneration = useRef(0);

  useEffect(() => {
    const refresh = () => setAttempt((value) => value + 1);
    window.addEventListener("focus", refresh);
    window.addEventListener("sp-auth", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("sp-auth", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  useEffect(() => {
    let alive = true;
    const generation = ++loadGeneration.current;
    setMatchRetrying(false);
    async function load() {
      setLoading(true);
      setError("");
      setLoggedOut(false);
      if (!getToken()) {
        setUser(null);
        setMatches(null);
        setLoggedOut(true);
        setLoading(false);
        return;
      }
      try {
        const response = await authFetch("/auth/me/");
        if (response.status === 401) throw new Error("SESSION_EXPIRED");
        if (!response.ok) throw new Error("We couldn't load your dashboard. Please try again.");
        const me: User = await response.json();
        const [list, recommendations] = await Promise.all([
          fetchAllOpportunities(),
          fetchRecommendations().then(
            (data) => ({ data, error: "" }),
            (reason: unknown) => ({
              data: null,
              error: reason instanceof Error ? reason.message : "Recommendations are unavailable.",
            })
          ),
        ]);
        if (recommendations.error === "SESSION_EXPIRED") throw new Error("SESSION_EXPIRED");
        if (!alive || generation !== loadGeneration.current) return;
        setUser(me);
        setOps(list);
        setMatches(recommendations.data);
        setMatchError(recommendations.error);
      } catch (reason) {
        if (!alive || generation !== loadGeneration.current) return;
        if (reason instanceof Error && reason.message === "SESSION_EXPIRED") {
          setLoggedOut(true);
          setUser(null);
          setMatches(null);
        } else {
          setError("We couldn't load your dashboard. Your saved items haven't been changed.");
        }
      } finally {
        if (alive && generation === loadGeneration.current) setLoading(false);
      }
    }
    load();
    return () => {
      alive = false;
    };
  }, [attempt]);

  async function retryMatches() {
    if (matchRetrying) return;
    const generation = loadGeneration.current;
    setMatchRetrying(true);
    try {
      const data = await fetchRecommendations();
      if (generation !== loadGeneration.current) return;
      setMatches(data);
      setMatchError("");
    } catch (reason) {
      if (generation !== loadGeneration.current) return;
      if (reason instanceof Error && reason.message === "SESSION_EXPIRED") {
        setLoggedOut(true);
        setUser(null);
        setMatches(null);
      } else {
        setMatchError(reason instanceof Error ? reason.message : "Recommendations are unavailable.");
      }
    } finally {
      if (generation === loadGeneration.current) setMatchRetrying(false);
    }
  }

  const saved = useMemo(() => {
    if (!user?.saved) return [];
    return ops.filter((o) => user.saved.includes(o.slug));
  }, [ops, user]);

  const level = user?.profile?.level || "";
  const recommended = matches?.results ?? [];

  const closing = useMemo(
    () =>
      ops
        .filter((o) => o.is_open && (o.days_left ?? 999) <= 21)
        .sort((a, b) => (a.days_left ?? 999) - (b.days_left ?? 999))
        .slice(0, 5),
    [ops]
  );

  if (loading) {
    return (
      <div className="container-x py-14" aria-busy="true">
        <div className="h-8 w-56 motion-safe:animate-pulse rounded-lg bg-black/[0.07]" />
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-28 motion-safe:animate-pulse rounded-2xl bg-black/[0.05]" />
          ))}
        </div>
        <div className="mt-8 h-64 motion-safe:animate-pulse rounded-2xl bg-black/[0.05]" />
      </div>
    );
  }

  if (error) {
    return <div className="container-x py-14" role="alert">
      <p>{error}</p>
      <button className="btn btn-primary mt-4" onClick={() => setAttempt(value => value + 1)}>Try again</button>
    </div>;
  }

  if (loggedOut || !user) {
    return (
      <div className="container-x py-20">
        <EmptyState
          icon={Lock}
          title="Log in to see your dashboard"
          className="mx-auto max-w-md"
          action={
            <>
              <Link href="/login?next=/dashboard" className="btn btn-primary">
                Log in
              </Link>
              <Link href="/register" className="btn btn-ghost">
                Create account
              </Link>
            </>
          }
        >
          Your saved opportunities and deadline watchlist live behind a free account.
        </EmptyState>
      </div>
    );
  }

  const firstName = user.first_name || user.email.split("@")[0];
  const soonCount = ops.filter((o) => o.is_open && (o.days_left ?? 999) <= 14).length;

  return (
    <div className="container-x py-10">
      <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Your dashboard</p>
          <h1 className="mt-2 text-[32px] font-bold leading-tight tracking-[-0.02em] sm:text-[38px]">
            Welcome back, {firstName}
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[15px] text-[var(--ink-soft)]">
            {user.profile?.university || "Your university"}
            <span className="text-[var(--muted)]">·</span>
            {level ? `Level ${level}` : "Academic level not set"}
            <Badge tone="success" className="ml-1">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" aria-hidden="true" />
              Active
            </Badge>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/dashboard/profile" className="btn btn-ghost">Edit profile</Link>
          {user.is_staff && (
            <Link href="/admin" className="btn btn-ghost">
              <ShieldCheck size={16} aria-hidden="true" />
              Admin portal
            </Link>
          )}
          <Link href="/opportunities" className="btn btn-primary">
            Find opportunities
            <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </div>

      <section className="card mt-7 p-5" aria-labelledby="profile-progress-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="profile-progress-title" className="text-lg font-bold">Your profile progress</h2>
          <Link href="/dashboard/profile" className="btn btn-ghost btn-sm">
            {user.profile?.completion_percentage === 100 ? "Edit profile" : "Complete your profile"}
          </Link>
        </div>
        {typeof user.profile?.completion_percentage === "number" ? <>
          <label htmlFor="dashboard-completion" className="mt-3 block text-sm">
            {user.profile.completion_percentage}% complete
          </label>
          <progress id="dashboard-completion" max="100" value={user.profile.completion_percentage}
            className="mt-2 block h-3 w-full accent-[var(--cobalt)]" />
          <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
            {(user.profile.missing_fields ?? []).filter(key => Object.hasOwn(fields, key)).map(key =>
              <li key={key}><Link className="underline" href={`/dashboard/profile#${key}`}>
                Add {fields[key as keyof typeof fields].toLowerCase()}
              </Link></li>)}
          </ul>
        </> : <p className="mt-3 text-sm">Profile progress is unavailable. You can still edit your profile.</p>}
      </section>

      <div className="mt-7 grid gap-4 sm:grid-cols-3">
        <StatTile icon={Bookmark} label="Saved opportunities" value={saved.length} />
        <StatTile
          icon={GraduationCap}
          label="Matching opportunities"
          value={matches ? matches.count : "—"}
          tone="success"
        />
        <StatTile icon={CalendarClock} label="Closing in 14 days" value={soonCount} tone="warning" />
      </div>

      <div className="mt-10 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.45fr)_minmax(0,0.85fr)]">
        <section>
          <div className="flex items-center justify-between">
            <h2 className="text-[20px] font-bold">Saved for later</h2>
            <Link href="/opportunities" className="btn btn-quiet btn-sm">
              Add more
            </Link>
          </div>

          {saved.length === 0 ? (
            <EmptyState
              icon={Bookmark}
              title="Nothing saved yet"
              className="mt-4"
              action={
                <Link href="/opportunities" className="btn btn-primary">
                  Browse opportunities
                </Link>
              }
            >
              Open any opportunity and choose “Save for later” to keep it here.
            </EmptyState>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {saved.map((op) => (
                <OpportunityCard key={op.id} op={op} compact />
              ))}
            </div>
          )}

          <section className="mt-10" aria-labelledby="matches-title">
            <h2 id="matches-title" className="text-[20px] font-bold">Matches for your profile</h2>
            <p className="mt-2 text-sm text-[var(--ink-soft)]">
              Rule-based suggestions, not eligibility guarantees. Verify requirements with the provider.
            </p>
            {matchError ? <div role="alert" className="mt-4">
              <p>We couldn't load your matches. Your saved opportunities are still available.</p>
              <button
                className="btn btn-ghost mt-3"
                onClick={retryMatches}
                disabled={matchRetrying}
                aria-busy={matchRetrying}
              >
                {matchRetrying ? "Retrying matches…" : "Retry matches"}
              </button>
            </div> : recommended.length === 0 ? <p className="card mt-4 p-5">
              No matches yet. Update your profile preferences or browse all opportunities.
            </p> : <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {recommended.map(({ opportunity, reasons }) => <div key={opportunity.id} className="min-w-0">
                <OpportunityCard op={opportunity} compact />
                <div className="mt-2 rounded-xl bg-[var(--cobalt-tint)] p-3 text-sm">
                  <h3 className="font-semibold">Why this matches</h3>
                  <ul className="mt-1 list-inside list-disc break-words">
                    {reasons.map(reason => <li key={reason}>{reason}</li>)}
                  </ul>
                </div>
              </div>)}
            </div>}
          </section>
        </section>

        <aside className="space-y-4">
          <div className="card p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-[17px] font-bold">Deadline watchlist</h2>
              <Badge tone="neutral">Next 21 days</Badge>
            </div>
            {closing.length === 0 ? (
              <p className="mt-4 text-[15px] text-[var(--ink-soft)]">
                No deadlines in the next three weeks. A good time to prepare documents.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--line)]">
                {closing.map((op) => (
                  <li key={op.id}>
                    <Link
                      href={`/opportunities/${op.slug}`}
                      className="group flex items-center gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <span
                        className={`grid h-11 w-11 shrink-0 place-items-center rounded-[10px] text-center leading-none ${
                          (op.days_left ?? 99) <= 7
                            ? "bg-[var(--danger-tint)] text-[var(--danger)]"
                            : "bg-[var(--warning-tint)] text-[var(--warning)]"
                        }`}
                      >
                        <span>
                          <span className="block text-[15px] font-bold">{op.days_left}</span>
                          <span className="block text-[10px] font-semibold uppercase">days</span>
                        </span>
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-[14px] font-semibold group-hover:text-[var(--cobalt)]">
                          {op.title}
                        </span>
                        <span className="block truncate text-[13px] text-[var(--muted)]">{op.provider}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card p-5">
            <h2 className="text-[17px] font-bold">Your profile</h2>
            {user.profile?.onboarding_status && user.profile.onboarding_status !== "completed" && (
              <Link href="/onboarding" className="btn btn-ghost btn-sm mt-3">
                {user.profile.onboarding_status === "not_started" ? "Set up your profile" : "Resume profile setup"}
              </Link>
            )}
            <dl className="mt-3 space-y-2.5 text-[14px]">
              {[
                ["Name", `${user.first_name} ${user.last_name}`.trim() || "—"],
                ["Email", user.email],
                ["Level", level],
                [
                  "Joined",
                  new Date(user.date_joined).toLocaleDateString("en-GB", { month: "short", year: "numeric" }),
                ],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-[var(--muted)]">{k}</dt>
                  <dd className="truncate text-right font-semibold">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="card p-5">
            <div className="flex items-center gap-2.5">
              <Sparkles size={18} className="text-[var(--cobalt)]" aria-hidden="true" />
              <h2 className="text-[17px] font-bold">Need help?</h2>
            </div>
            <p className="mt-2 text-[14.5px] leading-relaxed text-[var(--ink-soft)]">
              Ask Pulse about documents, deadlines or which scholarships fit your level.
            </p>
            <AskPulseButton
              question={`Any opportunities for level ${level} students?`}
              label="Ask Pulse"
              className="btn btn-ghost btn-sm mt-4"
            />
          </div>
        </aside>
      </div>
    </div>
  );
}
