"use client";

import { useMemo, useState } from "react";
import { SearchX, Search, X } from "lucide-react";
import type { Opportunity } from "@/lib/types";
import OpportunityCard from "./OpportunityCard";
import EmptyState from "./ui/EmptyState";

const KINDS = [
  { value: "", label: "All" },
  { value: "scholarship", label: "Scholarships" },
  { value: "exchange", label: "Exchange" },
  { value: "tech", label: "Tech training" },
  { value: "linkedin", label: "LinkedIn" },
  { value: "internship", label: "Internships" },
  { value: "graduate", label: "Graduate roles" },
];

const LEVELS = ["100", "200", "300", "400"];
const STUDY = [
  { value: "", label: "Any study level" },
  { value: "undergraduate", label: "Undergraduate" },
  { value: "masters", label: "Masters" },
  { value: "phd", label: "PhD" },
  { value: "training", label: "Training" },
];
const FUNDING = [
  { value: "", label: "Any funding" },
  { value: "full", label: "Fully funded" },
  { value: "partial", label: "Partial funding" },
  { value: "paid", label: "Paid" },
  { value: "free", label: "Free" },
  { value: "stipend", label: "Stipend" },
];

export default function OpportunityExplorer({
  opportunities,
  initialKind = "",
  initialStudy = "",
  initialQuery = "",
}: {
  opportunities: Opportunity[];
  initialKind?: string;
  initialStudy?: string;
  initialQuery?: string;
}) {
  const [kind, setKind] = useState(initialKind);
  const [level, setLevel] = useState("");
  const [study, setStudy] = useState(initialStudy);
  const [funding, setFunding] = useState("");
  const [openOnly, setOpenOnly] = useState(true);
  const [q, setQ] = useState(initialQuery);
  const [sort, setSort] = useState<"deadline" | "newest" | "title">("deadline");

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = opportunities.filter((op) => {
      if (kind && op.kind !== kind) return false;
      if (level && !(op.levels || []).includes(level)) return false;
      if (study && op.study_level !== study) return false;
      if (funding && op.funding !== funding) return false;
      if (openOnly && !op.is_open) return false;
      if (needle) {
        const hay = `${op.title} ${op.provider} ${op.summary} ${(op.tags || []).join(" ")} ${op.countries}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sort === "title") return a.title.localeCompare(b.title);
      if (sort === "newest") return b.id - a.id;
      const ad = a.deadline ? new Date(a.deadline).getTime() : Number.MAX_SAFE_INTEGER;
      const bd = b.deadline ? new Date(b.deadline).getTime() : Number.MAX_SAFE_INTEGER;
      return ad - bd;
    });
    return list;
  }, [opportunities, kind, level, study, funding, openOnly, q, sort]);

  const hasFilters = !!(kind || level || study || funding || q || !openOnly);

  function reset() {
    setKind("");
    setLevel("");
    setStudy("");
    setFunding("");
    setQ("");
    setOpenOnly(true);
  }

  return (
    <div>
      <div className="card sticky top-[76px] z-20 p-3.5 md:p-4">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-2.5 md:flex-row">
            <div className="relative flex-1">
              <Search
                size={17}
                className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                aria-hidden="true"
              />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search scholarships, providers, countries…"
                className="field !pl-10 !pr-9"
                aria-label="Search opportunities"
              />
              {q && (
                <button
                  onClick={() => setQ("")}
                  className="icon-btn absolute right-1.5 top-1/2 !h-7 !w-7 -translate-y-1/2"
                  aria-label="Clear search"
                >
                  <X size={15} />
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:w-auto">
              <select value={level} onChange={(e) => setLevel(e.target.value)} className="field" aria-label="Level">
                <option value="">Any level</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>Level {l}</option>
                ))}
              </select>
              <select value={study} onChange={(e) => setStudy(e.target.value)} className="field" aria-label="Study level">
                {STUDY.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
              <select value={funding} onChange={(e) => setFunding(e.target.value)} className="field" aria-label="Funding">
                {FUNDING.map((f) => (
                  <option key={f.value} value={f.value}>{f.label}</option>
                ))}
              </select>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as typeof sort)}
                className="field"
                aria-label="Sort"
              >
                <option value="deadline">Closing soonest</option>
                <option value="newest">Newest</option>
                <option value="title">A–Z</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="tablist"
              aria-label="Opportunity type"
              className="flex max-w-full gap-0.5 overflow-x-auto rounded-[10px] bg-[var(--surface)] p-1"
            >
              {KINDS.map((k) => {
                const active = kind === k.value;
                return (
                  <button
                    key={k.value}
                    role="tab"
                    aria-selected={active}
                    onClick={() => setKind(k.value)}
                    className={`shrink-0 rounded-[7px] px-3 py-1.5 text-[14px] font-semibold transition ${
                      active
                        ? "bg-white text-[var(--ink)] shadow-[0_1px_3px_rgba(11,18,32,0.12)]"
                        : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
                    }`}
                  >
                    {k.label}
                  </button>
                );
              })}
            </div>

            <label className="ml-auto flex cursor-pointer select-none items-center gap-2.5 text-[14px] font-semibold text-[var(--ink-soft)]">
              <span className="relative inline-flex">
                <input
                  type="checkbox"
                  role="switch"
                  checked={openOnly}
                  onChange={(e) => setOpenOnly(e.target.checked)}
                  className="peer sr-only"
                />
                <span className="h-5 w-9 rounded-full bg-[rgba(11,18,32,0.18)] transition peer-checked:bg-[var(--cobalt)] peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--cobalt)]" />
                <span className="absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow transition peer-checked:translate-x-4" />
              </span>
              Open only
            </label>
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <p className="text-[15px] text-[var(--ink-soft)]" aria-live="polite">
          <span className="font-bold text-[var(--ink)]">{results.length}</span>{" "}
          {results.length === 1 ? "opportunity" : "opportunities"}
          {q && <> for “{q}”</>}
        </p>
        {hasFilters && (
          <button onClick={reset} className="btn btn-quiet btn-sm">
            <X size={14} aria-hidden="true" />
            Clear filters
          </button>
        )}
      </div>

      {results.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="Nothing matches yet"
          className="mt-5"
          action={
            <button onClick={reset} className="btn btn-primary">
              Reset filters
            </button>
          }
        >
          Try removing a filter or searching a provider name, or ask Pulse which scholarships are open.
        </EmptyState>
      ) : (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((op) => (
            <OpportunityCard key={op.id} op={op} />
          ))}
        </div>
      )}
    </div>
  );
}
