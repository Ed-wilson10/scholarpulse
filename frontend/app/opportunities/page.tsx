import { Sparkles } from "lucide-react";
import { fetchOpportunitiesServer } from "@/lib/api";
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

export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ kind?: string; study?: string; q?: string }>;
}) {
  const params = await searchParams;
  const opportunities = await fetchOpportunitiesServer("");
  const openCount = opportunities.filter((o) => o.is_open).length;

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
          <span className="badge badge-outline">{opportunities.length} listings</span>
          <span className="badge badge-success">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--success)]" aria-hidden="true" />
            {openCount} open now
          </span>
        </div>
      </div>

      <div className="mt-8">
        {/* key remounts the explorer when the URL filters change (e.g. from the navbar) */}
        <OpportunityExplorer
          key={`${params.kind ?? ""}|${params.study ?? ""}|${params.q ?? ""}`}
          opportunities={opportunities}
          initialKind={params.kind || ""}
          initialStudy={params.study || ""}
          initialQuery={params.q || ""}
        />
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
