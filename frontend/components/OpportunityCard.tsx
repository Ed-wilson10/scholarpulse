import Image from "next/image";
import Link from "next/link";
import { Clock, MapPin, Star, Wallet } from "lucide-react";
import type { Opportunity } from "@/lib/types";
import { kindIcon } from "@/lib/icons";
import { DEADLINE_BADGE, KIND_LABEL, deadlineLabel, fundingLabel } from "@/lib/opportunity";
import Badge from "./ui/Badge";

export { KIND_LABEL, deadlineLabel };

const FALLBACK =
  "https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1200&q=80";

export default function OpportunityCard({ op, compact = false }: { op: Opportunity; compact?: boolean }) {
  const dl = deadlineLabel(op);
  const KindIcon = kindIcon(op.kind);

  return (
    <Link
      href={`/opportunities/${op.slug}`}
      className="card card-hover group flex h-full flex-col overflow-hidden"
    >
      <div className={`relative overflow-hidden ${compact ? "h-36" : "h-44"} bg-[var(--surface)]`}>
        <Image
          src={op.image_url || FALLBACK}
          alt=""
          fill
          unoptimized
          sizes="(max-width: 768px) 100vw, 33vw"
          className="object-cover transition duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <Badge tone="dark">
            <KindIcon size={13} aria-hidden="true" />
            {KIND_LABEL[op.kind] || op.kind}
          </Badge>
        </div>
        {op.featured && (
          <span
            className="absolute right-3 top-3 grid h-7 w-7 place-items-center rounded-md bg-white text-[var(--warning)] shadow-sm"
            title="Featured"
          >
            <Star size={14} fill="currentColor" aria-label="Featured" />
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="truncate text-[13px] font-semibold text-[var(--muted)]">{op.provider}</p>
        <h3 className="mt-1 line-clamp-2 text-[17px] font-bold leading-snug tracking-tight transition group-hover:text-[var(--cobalt)]">
          {op.title}
        </h3>
        {!compact && (
          <p className="mt-2 line-clamp-2 text-[15px] leading-relaxed text-[var(--ink-soft)]">{op.summary}</p>
        )}

        <div className="mt-auto pt-4">
          <div className="divider mb-3.5" />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-[13px] font-medium text-[var(--ink-soft)]">
            <Badge tone={DEADLINE_BADGE[dl.tone]}>
              <Clock size={13} aria-hidden="true" />
              {dl.text}
            </Badge>
            <span className="inline-flex items-center gap-1.5">
              <Wallet size={14} className="text-[var(--muted)]" aria-hidden="true" />
              {fundingLabel(op.funding)}
            </span>
            {op.host_country && (
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <MapPin size={14} className="shrink-0 text-[var(--muted)]" aria-hidden="true" />
                <span className="truncate">{op.host_country}</span>
              </span>
            )}
          </div>
          {!compact && !!op.levels?.length && (
            <p className="mt-2.5 text-[12.5px] text-[var(--muted)]">
              Levels {op.levels.slice(0, 4).join(" · ")}
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}
