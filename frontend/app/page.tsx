import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BellRing,
  Briefcase,
  Check,
  ClipboardCheck,
  Code2,
  Database,
  GraduationCap,
  Laptop,
  Library,
  Plane,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { fetchOpportunitiesServer } from "@/lib/api";
import OpportunityCard from "@/components/OpportunityCard";
import IconTile from "@/components/ui/IconTile";
import SectionHeader from "@/components/ui/SectionHeader";
import EmptyState from "@/components/ui/EmptyState";
import AskPulseButton from "@/components/AskPulseButton";

export const dynamic = "force-dynamic";

const CATEGORIES = [
  {
    name: "Masters scholarships",
    desc: "Fully funded postgraduate study in Ghana, Europe, the UK and beyond.",
    icon: GraduationCap,
    href: "/opportunities?study=masters",
  },
  {
    name: "Undergraduate funding",
    desc: "Tuition and maintenance support while you finish your first degree.",
    icon: Library,
    href: "/opportunities?study=undergraduate",
  },
  {
    name: "Exchange programs",
    desc: "A semester or a summer studying abroad, with travel covered.",
    icon: Plane,
    href: "/opportunities?kind=exchange",
  },
  {
    name: "Tech training",
    desc: "AWS re/Start, ALX, Google and other free skills programs.",
    icon: Code2,
    href: "/opportunities?kind=tech",
  },
  {
    name: "Graduate roles",
    desc: "Trainee schemes and graduate programs that hire final-year students.",
    icon: Briefcase,
    href: "/opportunities?kind=graduate",
  },
  {
    name: "Internships",
    desc: "Paid internships at global tech companies, remote or on site.",
    icon: Laptop,
    href: "/opportunities?kind=internship",
  },
];

const PROVIDERS = [
  "Mastercard Foundation",
  "Commonwealth",
  "DAAD",
  "Erasmus Mundus",
  "AWS re/Start",
  "AmaliTech",
  "ALX Africa",
  "Fulbright",
];

const STEPS = [
  {
    icon: SlidersHorizontal,
    t: "Filter to what fits you",
    d: "Choose your level, study type and funding preference. The results update instantly.",
  },
  {
    icon: ClipboardCheck,
    t: "Check documents and deadline",
    d: "Every listing shows what to prepare and how many days are left before it closes.",
  },
  {
    icon: Sparkles,
    t: "Ask Pulse when you are unsure",
    d: "The assistant answers scholarship questions only: types, documents, deadlines and eligibility.",
  },
];

export default async function HomePage() {
  const [featured, latest] = await Promise.all([
    fetchOpportunitiesServer("?featured=true"),
    fetchOpportunitiesServer("?ordering=-created_at"),
  ]);

  const showcase = (featured.length ? featured : latest).slice(0, 6);
  const newest = latest.slice(0, 3);
  const openCount = latest.filter((o) => o.is_open).length;
  const closingSoon = latest
    .filter((o) => o.is_open && o.days_left !== null && o.days_left >= 0)
    .sort((a, b) => (a.days_left ?? 0) - (b.days_left ?? 0))[0];

  return (
    <>
      {/* ---------------- HERO ---------------- */}
      <section className="relative overflow-hidden border-b border-[var(--line)]">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.5] [background-image:radial-gradient(rgba(11,18,32,0.07)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]"
          aria-hidden="true"
        />
        <div className="container-x relative grid items-center gap-12 pb-20 pt-14 lg:grid-cols-[1.05fr_0.95fr] lg:pb-24 lg:pt-20">
          <div>
            <span className="badge badge-outline !rounded-full !px-3 !py-1.5">
              For university students in Ghana, Levels 100 to 400
            </span>

            <h1 className="mt-6 text-[40px] font-bold leading-[1.04] tracking-[-0.03em] sm:text-[54px] lg:text-[60px]">
              Every scholarship and opportunity,{" "}
              <span className="text-[var(--cobalt)]">in one place.</span>
            </h1>

            <p className="lead mt-6 max-w-[520px]">
              Scholarships, exchange programs, free tech training and graduate roles, collected,
              organised so you know where to start. Always confirm details with the official provider.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href="/opportunities" className="btn btn-primary btn-lg">
                Explore opportunities
                <ArrowRight size={17} aria-hidden="true" />
              </Link>
              <Link href="/register" className="btn btn-ghost btn-lg">
                Create a free account
              </Link>
            </div>

            <ul className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3 text-[14px] font-medium text-[var(--ink-soft)]">
              {["Save opportunities", "Document checklists", "Free, always"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <Check size={16} className="text-[var(--success)]" strokeWidth={2.5} aria-hidden="true" />
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mx-auto w-full max-w-[500px]">
            <div className="relative aspect-[4/4.4] overflow-hidden rounded-[20px] bg-[var(--surface)] shadow-[0_30px_70px_rgba(11,18,32,0.18)]">
              <Image
                src="https://images.unsplash.com/photo-1543269865-cbf427effbad?auto=format&fit=crop&w=1400&q=85"
                alt="University students studying together"
                fill
                priority
                unoptimized
                sizes="(max-width: 1024px) 90vw, 500px"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0b1220]/50 via-transparent to-transparent" />
            </div>

            {closingSoon && (
              <Link
                href={`/opportunities/${closingSoon.slug}`}
                className="card absolute inset-x-4 -bottom-6 flex items-center gap-3.5 p-4 transition hover:border-[var(--line-strong)] sm:inset-x-auto sm:-left-6 sm:max-w-[330px]"
              >
                <IconTile icon={BellRing} tone="warning" />
                <div className="min-w-0">
                  <p className="text-[12.5px] font-semibold text-[var(--warning)]">
                    Closing in {closingSoon.days_left} days
                  </p>
                  <p className="truncate text-[15px] font-bold">{closingSoon.title}</p>
                </div>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* ---------------- PROVIDERS + STATS ---------------- */}
      <section className="border-b border-[var(--line)] bg-white">
        <div className="container-x flex flex-col gap-6 py-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex shrink-0 items-center gap-8">
            <div>
              <p className="text-[26px] font-bold leading-none tracking-tight">{openCount || "—"}</p>
              <p className="mt-1 text-[13px] text-[var(--muted)]">Open right now</p>
            </div>
            <div className="h-10 w-px bg-[var(--line)]" />
            <div>
              <p className="text-[26px] font-bold leading-none tracking-tight">100–400</p>
              <p className="mt-1 text-[13px] text-[var(--muted)]">Levels covered</p>
            </div>
          </div>
          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[var(--muted)]">
              Programs we track
            </p>
            <ul className="mt-2.5 flex flex-wrap gap-x-6 gap-y-2">
              {PROVIDERS.map((name) => (
                <li key={name} className="text-[15px] font-semibold text-[var(--ink-soft)]">
                  {name}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ---------------- CATEGORIES ---------------- */}
      <section className="container-x py-20">
        <SectionHeader
          eyebrow="Browse by goal"
          title="Find what fits where you are in your degree."
          action={{ href: "/opportunities", label: "Browse all" }}
        />

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CATEGORIES.map((c) => (
            <Link key={c.name} href={c.href} className="card card-hover group flex gap-4 p-5">
              <IconTile icon={c.icon} />
              <div className="min-w-0">
                <h3 className="flex items-center gap-1.5 text-[17px] font-bold leading-tight">
                  {c.name}
                  <ArrowRight
                    size={15}
                    className="text-[var(--muted)] opacity-0 transition group-hover:translate-x-0.5 group-hover:opacity-100"
                    aria-hidden="true"
                  />
                </h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--ink-soft)]">{c.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------------- FEATURED GRID ---------------- */}
      <section className="border-y border-[var(--line)] bg-white py-20">
        <div className="container-x">
          <SectionHeader
            eyebrow="Featured"
            title="Handpicked opportunities"
            description="Explore document checklists and official links. Demo deadlines are placeholders; confirm dates with each provider."
            action={{ href: "/opportunities", label: "Browse all" }}
          />

          {showcase.length === 0 ? (
            <EmptyState icon={Database} title="No opportunities yet" className="mt-10">
              The opportunity database is empty right now. Start the backend and run the seed command.
            </EmptyState>
          ) : (
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {showcase.map((op) => (
                <OpportunityCard key={op.id} op={op} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ---------------- HOW IT WORKS ---------------- */}
      <section className="container-x py-20">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="eyebrow">How it works</p>
            <h2 className="section-title mt-2">From “where do I start?” to “I applied.”</h2>
            <p className="lead mt-4 max-w-md !text-[16px]">
              Most students miss opportunities because the information is scattered. ScholarPulse keeps
              the deadline, the documents and the official link on one page.
            </p>
            <Link href="/register" className="btn btn-dark mt-7">
              Start with a free account
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>

          <ol className="relative space-y-3">
            {STEPS.map((s, i) => (
              <li key={s.t} className="card flex items-start gap-4 p-5">
                <IconTile icon={s.icon} />
                <div>
                  <p className="text-[12.5px] font-semibold text-[var(--muted)]">Step {i + 1}</p>
                  <h3 className="mt-0.5 text-[17px] font-bold">{s.t}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-[var(--ink-soft)]">{s.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ---------------- CHATBOT CALLOUT ---------------- */}
      <section className="container-x pb-20">
        <div className="relative overflow-hidden rounded-[36px] bg-[var(--ink)] px-6 py-14 text-white sm:px-12">
          <div className="pointer-events-none absolute right-[-60px] top-[-100px] h-80 w-80 rounded-full bg-[#2350FF] opacity-40 blur-[80px]" aria-hidden="true" />
          <div className="pointer-events-none absolute bottom-[-120px] left-[20%] h-72 w-72 rounded-full bg-[#FF5A36]/70 opacity-40 blur-[80px]" aria-hidden="true" />
          <div className="relative grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <span className="badge !rounded-full bg-white/10 !px-3 !py-1.5 text-white/80">
                <Sparkles size={13} aria-hidden="true" /> Pulse assistant
              </span>
              <h2 className="section-title mt-4">Stuck on a question? Ask Pulse.</h2>
              <p className="mt-4 max-w-md text-[16px] leading-relaxed text-white/65">
                A focused assistant that only talks about scholarships. It reads the live opportunity
                database, so when a deadline changes, its answers change too.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {["Scholarship types", "Documents needed", "Deadlines", "Eligibility"].map((topic) => (
                  <span key={topic} className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[12px] font-semibold text-white/75">
                    {topic}
                  </span>
                ))}
              </div>
              <AskPulseButton
                question="What scholarships are open for masters?"
                label="Try Pulse now"
                className="btn mt-7 bg-white text-[var(--ink)] hover:bg-white/90"
              />
            </div>

            {/* Static preview that mirrors the real chat design */}
            <div className="rounded-3xl border border-white/15 bg-white/10 p-4 backdrop-blur-md" aria-hidden="true">
              <div className="flex justify-end">
                <p className="max-w-[85%] rounded-2xl rounded-br-md bg-[var(--cobalt)] px-4 py-3 text-[13px] text-white">
                  What documents do I need for a masters scholarship?
                </p>
              </div>
              <div className="mt-3 flex gap-3 rounded-2xl rounded-bl-md bg-white p-4">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[var(--cobalt-tint)] text-[var(--cobalt)]">
                  <Sparkles size={14} />
                </span>
                <div className="text-[14.5px] leading-relaxed text-[var(--ink-soft)]">
                  <p>Most masters applications ask for a similar core set:</p>
                  <ul className="mt-1.5 list-disc space-y-0.5 pl-4 marker:text-[var(--muted)]">
                    <li>Academic transcripts</li>
                    <li>Motivation letter and two references</li>
                    <li>Passport and proof of English</li>
                  </ul>
                  <div className="mt-3 flex items-center gap-2.5 rounded-xl border border-[var(--line)] p-2.5">
                    <span className="icon-tile icon-tile-sm">
                      <GraduationCap size={15} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13.5px] font-semibold text-[var(--ink)]">
                        DAAD EPOS Postgraduate Courses
                      </span>
                      <span className="block text-[12px] text-[var(--muted)]">DAAD Germany</span>
                    </span>
                    <span className="badge badge-outline">Example</span>
                  </div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {["Show upcoming deadlines", "Masters only"].map((topic) => (
                  <span key={topic} className="rounded-full bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white/80">{topic}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- NEWEST ---------------- */}
      {newest.length > 0 && (
        <section className="container-x pb-4">
          <SectionHeader
            eyebrow="Just added"
            title="New in the database"
            action={{ href: "/opportunities?ordering=newest", label: "See everything new" }}
          />
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {newest.map((op) => (
              <OpportunityCard key={op.id} op={op} compact />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
