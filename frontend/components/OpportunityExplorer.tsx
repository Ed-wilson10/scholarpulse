"use client";

import { useOptimistic, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Opportunity } from "@/lib/types";
import OpportunityCard from "./OpportunityCard";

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
  count = opportunities.length,
  next,
  previous,
}: {
  opportunities: Opportunity[];
  count?: number;
  next?: string | null;
  previous?: string | null;
  // Accepted until #18 switches the listings page to paginated props.
  initialKind?: string;
  initialStudy?: string;
  initialQuery?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [query, setQuery] = useOptimistic(search.toString());
  const params = new URLSearchParams(query);
  const kind = params.get("kind") || "";
  const level = params.get("level") || "";
  const study = params.get("study") || "";
  const funding = params.get("funding") || "";
  const openOnly = params.get("open") !== "all";
  const q = params.get("q") || "";
  const sort = params.get("ordering") || "deadline";
  const number = Number(params.get("page"));
  const page = Number.isSafeInteger(number) && number > 0 ? number : 1;
  const hasFilters = kind || level || study || funding || q || !openOnly || sort !== "deadline";

  function navigate(target: URLSearchParams, scroll = false) {
    const value = target.toString();
    startTransition(() => {
      setQuery(value);
      router.push(value ? `${pathname}?${value}` : pathname, { scroll });
    });
  }

  function change(key: string, value: string) {
    const target = new URLSearchParams(params);
    target.delete("page");
    if (value) target.set(key, value);
    else target.delete(key);
    navigate(target, key === "page");
  }

  function reset() {
    navigate(new URLSearchParams());
  }

  return (
    <div>
      <div className="card sticky top-[84px] z-20 p-4 md:p-5">
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-3 md:flex-row">
            <form
              className="relative flex-1"
              role="search"
              onSubmit={(event) => {
                event.preventDefault();
                change("q", String(new FormData(event.currentTarget).get("q")).trim());
              }}
            >
              <input
                key={query}
                name="q"
                defaultValue={q}
                placeholder="Search scholarships, providers, countries…"
                className="field !pr-20"
                aria-label="Search opportunities"
              />
              <button className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold text-[var(--cobalt)]">
                Search
              </button>
            </form>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:w-auto">
              <select value={level} onChange={(e) => change("level", e.target.value)} className="field !py-3" aria-label="Level">
                <option value="">Any level</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>Level {l}</option>
                ))}
              </select>
              <select value={study} onChange={(e) => change("study", e.target.value)} className="field !py-3" aria-label="Study level">
                {STUDY.map((s) => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
              <select value={funding} onChange={(e) => change("funding", e.target.value)} className="field !py-3" aria-label="Funding">
                {FUNDING.map((f) => (
                  <option key={f.value} value={f.value}>{f.label}</option>
                ))}
              </select>
              <select value={sort} onChange={(e) => change("ordering", e.target.value)} className="field !py-3" aria-label="Sort">
                <option value="deadline">Closing soonest</option>
                <option value="newest">Newest</option>
                <option value="title">A–Z</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {KINDS.map((k) => (
              <button
                key={k.value}
                aria-pressed={kind === k.value}
                onClick={() => change("kind", k.value)}
                className={`rounded-full px-3 py-1.5 text-[12px] font-bold transition ${
                  kind === k.value
                    ? "bg-[var(--ink)] text-white"
                    : "bg-[var(--cream)] text-[var(--ink-soft)] hover:bg-[#E8EDFF] hover:text-[var(--cobalt)]"
                }`}
              >
                {k.label}
              </button>
            ))}
            <label className="ml-auto flex cursor-pointer items-center gap-2 text-[12px] font-semibold text-[var(--ink-soft)]">
              <input
                type="checkbox"
                checked={openOnly}
                onChange={(e) => change("open", e.target.checked ? "" : "all")}
                className="h-4 w-4 accent-[var(--cobalt)]"
              />
              Open only
            </label>
          </div>
        </div>
      </div>

      <div className="mt-6 flex items-center justify-between gap-3">
        <p className="text-[13.5px] font-semibold text-[var(--ink-soft)]">
          <span className="font-black text-[var(--ink)]">{count}</span>{" "}
          {count === 1 ? "opportunity" : "opportunities"}
          {q && <> for “{q}”</>}
        </p>
        {hasFilters && (
          <button onClick={reset} className="text-[12.5px] font-bold text-[var(--cobalt)] hover:underline">
            Clear filters
          </button>
        )}
      </div>

      {opportunities.length === 0 ? (
        <div className="card mt-6 p-12 text-center">
          <p className="text-4xl">🔎</p>
          <h3 className="mt-3 text-xl font-black">Nothing matches yet</h3>
          <p className="mx-auto mt-2 max-w-sm text-sm text-[var(--ink-soft)]">
            Try removing a filter, searching a provider name, or ask Pulse which scholarships are open.
          </p>
          <button onClick={reset} className="btn btn-primary mt-5">
            Reset filters
          </button>
        </div>
      ) : (
        <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {opportunities.map((op) => (
            <OpportunityCard key={op.id} op={op} />
          ))}
        </div>
      )}
      {(previous || next) && (
        <nav aria-label="Opportunity pages" className="mt-8 flex items-center justify-center gap-4">
          <button
            className="btn btn-primary disabled:opacity-50"
            disabled={pending || !previous || page === 1}
            onClick={() => change("page", String(page - 1))}
          >
            Previous
          </button>
          <span aria-live="polite">Page {page}</span>
          <button
            className="btn btn-primary disabled:opacity-50"
            disabled={pending || !next}
            onClick={() => change("page", String(page + 1))}
          >
            Next
          </button>
        </nav>
      )}
    </div>
  );
}
