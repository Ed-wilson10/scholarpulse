import Link from "next/link";
import { fetchOpportunityPage } from "@/lib/opportunity-page";
import type { Opportunity, Paginated } from "@/lib/types";
import { opportunityPage } from "@/lib/pagination";
import OpportunityExplorer from "@/components/OpportunityExplorer";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "All opportunities — ScholarPulse",
  description:
    "Filter scholarships, exchange programs, tech training, internships and graduate roles for Ghanaian university students.",
};

type RawSearchParams = Record<string, string | string[] | undefined>;

const PAGE_PARAMS = [
  "kind",
  "level",
  "study",
  "funding",
  "q",
  "ordering",
  "open",
  "page",
] as const;

function first(value: string | string[] | undefined): string {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

function buildApiParams(params: RawSearchParams): URLSearchParams {
  const api = new URLSearchParams();

  const kind = first(params.kind).trim();
  if (kind) api.set("kind", kind);

  const study = first(params.study).trim();
  if (study) api.set("study_level", study);

  const level = first(params.level).trim();
  if (level) api.set("level", level);

  const funding = first(params.funding).trim();
  if (funding) api.set("funding", funding);

  const q = first(params.q).trim();
  if (q) api.set("q", q);

  const ordering = first(params.ordering).trim();
  if (ordering === "newest") api.set("ordering", "-created_at");
  else if (ordering === "deadline" || ordering === "title") api.set("ordering", ordering);

  if (first(params.open) !== "all") api.set("open", "open");

  api.set("page", String(opportunityPage(first(params.page))));

  return api;
}

function buildPageHref(params: RawSearchParams): string {
  const query = new URLSearchParams();
  for (const key of PAGE_PARAMS) {
    const value = first(params[key]).trim();
    if (value) query.set(key, value);
  }
  const search = query.toString();
  return search ? `/opportunities?${search}` : "/opportunities";
}

export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const params = await searchParams;
  const retryHref = buildPageHref(params);

  let data: Paginated<Opportunity> | null = null;
  try {
    data = await fetchOpportunityPage(buildApiParams(params));
  } catch (error) {
    console.error("Failed to load opportunities", error);
  }

  return (
    <div className="container-x py-10">
      <nav className="flex items-center gap-2 text-[12px] font-semibold text-[var(--ink-soft)]">
        <Link href="/" className="hover:text-[var(--cobalt)]">Home</Link>
        <span>/</span>
        <span className="text-[var(--ink)]">Opportunities</span>
      </nav>

      <div className="mt-5 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-[38px] font-black leading-[1.02] tracking-[-0.04em] sm:text-[48px]">
            Find your next move.
          </h1>
          <p className="mt-3 max-w-2xl text-[14.5px] leading-relaxed text-[var(--ink-soft)]">
            Scholarships, exchanges, free tech training, internships and graduate schemes — all in one
            grid. Filter by your level so you only see what you can actually apply for.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data && (
            <>
              <span className="pill bg-white text-[var(--ink-soft)] shadow-sm">
                {data.count} live listings
              </span>
              <span className="pill bg-[#E3FBF3] text-[#059669]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                Updated regularly
              </span>
            </>
          )}
        </div>
      </div>

      <div className="mt-8">
        {data ? (
          <OpportunityExplorer
            opportunities={data.results}
            count={data.count}
            next={data.next}
            previous={data.previous}
          />
        ) : (
          <div role="alert" className="card p-10 text-center">
            <p className="text-4xl" aria-hidden="true">
              ⚠️
            </p>
            <h2 className="mt-3 text-xl font-black">We couldn&apos;t load opportunities</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[var(--ink-soft)]">
              Something went wrong while fetching the listings. Check your connection and try again.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-4">
              <a href={retryHref} className="btn btn-primary">
                Try again
              </a>
              <Link
                href="/opportunities"
                className="text-[13px] font-bold text-[var(--cobalt)] hover:underline"
              >
                View all opportunities
              </Link>
            </div>
          </div>
        )}
      </div>

      <div className="card mt-14 flex flex-col items-start justify-between gap-5 bg-[#E8EDFF] p-7 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-[20px] font-black">Not sure where you fit?</h2>
          <p className="mt-1 max-w-lg text-[13.5px] text-[var(--ink-soft)]">
            Open the Pulse assistant and describe your level, course or the country you want to study
            in. It will point you to the closest matches.
          </p>
        </div>
        <Link href="/register" className="btn btn-primary shrink-0">
          Save opportunities
        </Link>
      </div>
    </div>
  );
}
