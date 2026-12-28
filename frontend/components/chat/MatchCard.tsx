import Link from "next/link";
import { ChevronRight, Star } from "lucide-react";
import type { ChatMatch } from "@/lib/types";
import { kindIcon } from "@/lib/icons";
import { DEADLINE_BADGE, KIND_LABEL, deadlineLabel, fundingLabel } from "@/lib/opportunity";
import Badge from "../ui/Badge";

export default function MatchCard({ match, onNavigate }: { match: ChatMatch; onNavigate?: () => void }) {
  const Icon = kindIcon(match.kind);
  const dl = deadlineLabel(match);
  const meta = [KIND_LABEL[match.kind] || match.kind, match.funding ? fundingLabel(match.funding) : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <Link
      href={`/opportunities/${match.slug}`}
      onClick={onNavigate}
      className="group flex items-center gap-3 rounded-xl border border-[var(--line)] bg-white p-2.5 pr-2 transition hover:border-[var(--line-strong)] hover:shadow-[0_4px_14px_rgba(11,18,32,0.06)]"
    >
      <span className="icon-tile icon-tile-sm" aria-hidden="true">
        <Icon size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5">
          <span className="truncate text-[14px] font-semibold text-[var(--ink)] group-hover:text-[var(--cobalt)]">
            {match.title}
          </span>
          {match.featured && (
            <Star size={12} className="shrink-0 text-[var(--warning)]" fill="currentColor" aria-label="Featured" />
          )}
        </span>
        <span className="block truncate text-[12.5px] text-[var(--muted)]">
          {match.provider}
          {meta && <> · {meta}</>}
        </span>
      </span>
      <Badge tone={DEADLINE_BADGE[dl.tone]} className="shrink-0 !text-[12px]">
        {dl.text}
      </Badge>
      <ChevronRight size={16} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
    </Link>
  );
}
