import Link from "next/link";
import { fetchOpportunityPage } from "@/lib/opportunity-page";
import type { Opportunity, Paginated } from "@/lib/types";
import { opportunityPage } from "@/lib/pagination";
import { Sparkles } from "lucide-react";
import OpportunityExplorer from "@/components/OpportunityExplorer";
import Breadcrumbs from "@/components/ui/Breadcrumbs";
import AskPulseButton from "@/components/AskPulseButton";
import IconTile from "@/components/ui/IconTile";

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
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Opportunities" }]} />

      <div className="mt-5 flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
        <div>
          <h1 className="text-[34px] font-bold leading-[1.05] tracking-[-0.025em] sm:text-[44px]">
            Find your next opportunity
          </h1>
          <p className="lead mt-3 max-w-2xl !text-[16px]">
            Scholarships, exchanges, free tech training, internships and graduate schemes. Filter by your
            level so you only see what you can actually apply for.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data && (
            <>
              <span className="badge badge-outline">
                {data.count} matching listings
              </span>
              <span className="badge badge-success">
                {first(params.open) === "all" ? "Includes closed listings" : "Open listings only"}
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

      <div className="card mt-14 flex flex-col items-start justify-between gap-5 p-6 sm:flex-row sm:items-center">
        <div className="flex items-start gap-4">
          <IconTile icon={Sparkles} />
          <div>
            <h2 className="text-[18px] font-bold">Not sure where you fit?</h2>
            <p className="mt-1 max-w-lg text-[15px] text-[var(--ink-soft)]">
              Describe your level, course or the country you want to study in, and Pulse will point you
              to the closest matches.
            </p>
          </div>
        </div>
        <AskPulseButton
          question="Any opportunities for level 300 students?"
          label="Ask Pulse"
          className="btn btn-primary shrink-0"
        />
      </div>
    </div>
  );
}
