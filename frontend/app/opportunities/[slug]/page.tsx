import Image from "next/image";
import Link from "next/link";
import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  ArrowUpRight,
  BadgeCheck,
  CalendarClock,
  CheckCircle2,
  Globe2,
  Info,
  Layers,
  Lightbulb,
  MapPin,
  Wallet,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { fetchOpportunity } from "@/lib/api";
import { kindIcon } from "@/lib/icons";
import { DEADLINE_BADGE, KIND_LABEL, deadlineLabel, fundingLabel } from "@/lib/opportunity";
import SaveButton from "@/components/SaveButton";
import AskPulseButton from "@/components/AskPulseButton";
import Badge from "@/components/ui/Badge";
import Breadcrumbs from "@/components/ui/Breadcrumbs";

export const dynamic = "force-dynamic";

const getOpportunity = cache(fetchOpportunity);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  try {
    const op = await getOpportunity(slug);
    return { title: `${op.title} — ScholarPulse`, description: op.summary };
  } catch {
    return { title: "Opportunity unavailable — ScholarPulse" };
  }
}

const FALLBACK =
  "https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=1600&q=85";

function Fact({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <Icon size={18} className="mt-0.5 shrink-0 text-[var(--muted)]" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-[13px] text-[var(--muted)]">{label}</p>
        <p className="text-[15px] font-semibold">{value}</p>
      </div>
    </div>
  );
}

export default async function OpportunityDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  let op;
  try {
    op = await getOpportunity(slug);
  } catch {
    notFound();
  }

  const dl = deadlineLabel(op);
  const documents: string[] = op.documents || [];
  const tags: string[] = op.tags || [];
  const KindIcon = kindIcon(op.kind);
  const studyLevel = op.study_level ? op.study_level[0].toUpperCase() + op.study_level.slice(1) : "—";

  return (
    <div className="container-x py-8">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Opportunities", href: "/opportunities" },
          { label: op.title },
        ]}
      />

      <div className="relative mt-5 h-[230px] overflow-hidden rounded-[20px] bg-[var(--surface)] sm:h-[300px]">
        <Image
          src={op.image_url || FALLBACK}
          alt=""
          fill
          priority
          unoptimized
          sizes="(max-width: 1180px) 100vw, 1180px"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0b1220]/85 via-[#0b1220]/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="dark">
              <KindIcon size={13} aria-hidden="true" />
              {KIND_LABEL[op.kind] || op.kind}
            </Badge>
            {op.verified && (
              <Badge tone="dark">
                <BadgeCheck size={13} className="text-emerald-300" aria-hidden="true" />
                Source checked
              </Badge>
            )}
          </div>
          <p className="mt-3 text-[14px] font-semibold text-white/70">{op.provider}</p>
          <h1 className="mt-1 max-w-4xl text-[28px] font-bold leading-[1.08] tracking-[-0.02em] text-white sm:text-[38px]">
            {op.title}
          </h1>
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1.5fr_0.9fr]">
        <div className="min-w-0">
          <div className="card grid gap-5 p-5 sm:grid-cols-2 lg:grid-cols-4">
            <Fact icon={Wallet} label="Funding" value={fundingLabel(op.funding)} />
            <Fact icon={Layers} label="Study level" value={studyLevel} />
            <Fact icon={MapPin} label="Host" value={op.host_country || "Various"} />
            <Fact icon={Globe2} label="Open to" value={op.countries || "See official page"} />
          </div>

          <section className="card mt-4 p-6">
            <h2 className="text-[18px] font-bold">Overview</h2>
            <p className="mt-3 text-[16px] leading-relaxed text-[var(--ink-soft)]">{op.description || op.summary}</p>
          </section>

          <section className="card mt-4 p-6">
            <h2 className="text-[18px] font-bold">Who can apply</h2>
            <p className="mt-3 whitespace-pre-line text-[16px] leading-relaxed text-[var(--ink-soft)]">
              {op.eligibility || "Check the official provider page for the full eligibility rules."}
            </p>
            {(op.levels?.length ?? 0) > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[13px] text-[var(--muted)]">Eligible levels</span>
                {op.levels.map((l: string) => (
                  <Badge key={l} tone="neutral">
                    Level {l}
                  </Badge>
                ))}
              </div>
            )}
          </section>

          <section className="card mt-4 p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-[18px] font-bold">Documents checklist</h2>
              <Badge tone="accent">
                {documents.length} {documents.length === 1 ? "item" : "items"}
              </Badge>
            </div>
            {documents.length === 0 ? (
              <p className="mt-3 text-[16px] text-[var(--ink-soft)]">
                The provider has not published a fixed list. Prepare your transcript, ID, CV and a motivation
                letter, then confirm on the official page.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-[var(--line)] rounded-xl border border-[var(--line)]">
                {documents.map((doc) => (
                  <li key={doc} className="flex items-start gap-3 px-4 py-3 text-[15px] font-medium">
                    <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-[var(--cobalt)]" aria-hidden="true" />
                    {doc}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-4 flex items-start gap-2 text-[13.5px] text-[var(--muted)]">
              <Info size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
              Requirements can change. Always confirm with the official provider before you pay for
              transcripts or courier documents.
            </p>
          </section>

          {tags.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-1.5">
              {tags.map((t) => (
                <Link
                  key={t}
                  href={`/opportunities?q=${encodeURIComponent(t)}`}
                  className="badge badge-outline transition hover:text-[var(--cobalt)] hover:shadow-[inset_0_0_0_1px_var(--cobalt)]"
                >
                  {t}
                </Link>
              ))}
            </div>
          )}
        </div>

        <aside className="lg:sticky lg:top-[88px] lg:self-start">
          <div className="card p-5">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[var(--muted)]">
              <CalendarClock size={16} aria-hidden="true" />
              Application deadline
            </div>
            <p className="mt-1.5 text-[24px] font-bold leading-tight tracking-tight">
              {op.deadline
                ? new Date(op.deadline).toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })
                : "Rolling / not stated"}
            </p>
            <Badge tone={DEADLINE_BADGE[dl.tone]} className="mt-2">
              {dl.text}
            </Badge>

            <div className="mt-5 space-y-2">
              {op.application_url ? (
                <a
                  href={op.application_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-lg w-full"
                >
                  Apply on official page
                  <ArrowUpRight size={17} aria-hidden="true" />
                </a>
              ) : (
                <div className="rounded-[10px] bg-[var(--surface)] px-4 py-3 text-center text-[14px] font-semibold text-[var(--ink-soft)]">
                  No application link listed yet
                </div>
              )}
              <SaveButton slug={op.slug} />
              <AskPulseButton question={`What documents do I need for ${op.title} and when is the deadline?`} />
            </div>

            <dl className="mt-5 space-y-2.5 border-t border-[var(--line)] pt-4 text-[14px]">
              {[
                ["Study level", studyLevel],
                ["Eligible levels", op.levels?.length ? op.levels.map((l: string) => `L${l}`).join(", ") : "All levels"],
                ["Host", op.host_country || "—"],
                ["Views", String(op.views)],
              ].map(([k, v]) => (
                <div key={k} className="flex items-start justify-between gap-3">
                  <dt className="text-[var(--muted)]">{k}</dt>
                  <dd className="text-right font-semibold">{v}</dd>
                </div>
              ))}
            </dl>

            {op.source_url && (
              <a
                href={op.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 flex items-center justify-center gap-1 text-[13.5px] font-semibold text-[var(--cobalt)] hover:underline"
              >
                View source page
                <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            )}
          </div>

          <div className="card mt-4 flex gap-3 p-5">
            <Lightbulb size={19} className="mt-0.5 shrink-0 text-[var(--warning)]" aria-hidden="true" />
            <div>
              <p className="text-[14px] font-bold">Quick tip</p>
              <p className="mt-1 text-[14.5px] leading-relaxed text-[var(--ink-soft)]">
                Start your references early. Lecturers are busy, and most scholarships close without
                extensions. Ask at least three weeks before the deadline.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
