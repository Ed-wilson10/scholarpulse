import Link from "next/link";
import { fetchOpportunitiesServer } from "@/lib/api";
import OpportunityCard from "@/components/OpportunityCard";
import HeroCarousel from "@/components/HeroCarousel";

export const dynamic = "force-dynamic";

const CATEGORIES = [
  {
    name: "Masters scholarships",
    desc: "Fully funded postgraduate study in Ghana, Europe, the UK and beyond.",
    href: "/opportunities?study=masters",
  },
  {
    name: "Undergraduate funding",
    desc: "Tuition and maintenance support while you finish your first degree.",
    href: "/opportunities?study=undergraduate",
  },
  {
    name: "PhD funding",
    desc: "Doctoral scholarships and research funding for eligible candidates.",
    href: "/opportunities?study=phd",
  },
  {
    name: "Fully funded options",
    desc: "Scholarships that cover tuition and other major study costs.",
    href: "/opportunities?q=fully funded",
  },
];

export default async function HomePage() {
  const [featured, latest] = await Promise.all([
    fetchOpportunitiesServer("?featured=true"),
    fetchOpportunitiesServer("?ordering=-created_at"),
  ]);

  const showcase = (featured.length ? featured : latest).slice(0, 6);
  const newest = latest.slice(0, 3);

  return (
    <>
      {/* ---------------- HERO ---------------- */}
      <section className="relative min-h-[620px] overflow-hidden bg-[var(--ink)]">
        <HeroCarousel />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(11,18,32,0.78)_0%,rgba(11,18,32,0.48)_52%,rgba(11,18,32,0.08)_100%)]" />
        <div className="container-x relative flex min-h-[620px] items-center py-16 lg:py-20">
          <div className="w-full max-w-[650px]">
              <p className="text-[12px] font-black uppercase tracking-[0.18em] text-[var(--mint)]">
                Scholarships · Exchanges · Academic opportunities
              </p>
              <h1 className="mt-5 text-[43px] font-black leading-[0.98] tracking-[-0.045em] text-white sm:text-[58px] lg:text-[68px]">
                Find the right
                <br />
                <span className="text-[var(--cobalt)]">scholarship</span> for
                <br />
                your future
              </h1>
              <p className="mt-6 max-w-[520px] text-[15px] leading-relaxed text-white/72 sm:text-[16px]">
                Explore top scholarships, exchange programs and academic opportunities worldwide.
              </p>

              <form
                action="/opportunities"
                method="get"
                className="mt-8 flex max-w-[520px] items-center rounded-full bg-white p-1.5 shadow-[0_18px_50px_rgba(0,0,0,0.24)]"
              >
                <span className="ml-3 text-[22px] text-[var(--ink-soft)]" aria-hidden="true">⌕</span>
                <input
                  name="q"
                  type="search"
                  placeholder="Search scholarships..."
                  aria-label="Search scholarships"
                  className="min-w-0 flex-1 bg-transparent px-3 py-3 text-[14px] text-[var(--ink)] outline-none placeholder:text-[var(--ink-soft)]/65"
                />
                <button
                  type="submit"
                  aria-label="Search"
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--cobalt)] text-xl text-white transition hover:bg-[var(--cobalt-deep)]"
                >
                  →
                </button>
              </form>

              <div className="mt-5 flex flex-wrap gap-2">
                {[
                  ["🎓", "Scholarships", "/opportunities?kind=scholarship"],
                  ["🌐", "Exchange programs", "/opportunities?kind=exchange"],
                  ["🏆", "Masters", "/opportunities?study=masters"],
                  ["📚", "Undergraduate", "/opportunities?study=undergraduate"],
                ].map(([icon, label, href]) => (
                  <Link
                    key={label}
                    href={href}
                    className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/5 px-3.5 py-2 text-[12px] font-bold text-white transition hover:border-white/60 hover:bg-white/10"
                  >
                    <span aria-hidden="true">{icon}</span>
                    {label}
                  </Link>
                ))}
              </div>
            </div>
        </div>
      </section>

      {/* ---------------- PROVIDER MARQUEE ---------------- */}
      <section className="border-y border-[var(--line)] bg-[var(--ink)] py-4 text-white">
        <div className="overflow-hidden">
          <div className="marquee-track gap-10">
            {[0, 1].map((copy) => (
              <div key={copy} className="flex shrink-0 items-center gap-10">
                {[
                  "Mastercard Foundation",
                  "Commonwealth Scholarships",
                  "DAAD",
                  "Erasmus Mundus",
                  "Fulbright",
                  "Mandela Rhodes",
                  "Global UGRAD",
                ].map((name) => (
                  <span
                    key={`${copy}-${name}`}
                    className="whitespace-nowrap text-[12px] font-black uppercase tracking-[0.18em] text-white/45"
                  >
                    {name} <span className="ml-10 text-[var(--amber)]">✦</span>
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- CATEGORIES ---------------- */}
      <section className="container-x py-20">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-[var(--cobalt)]">
              Pick your lane
            </p>
            <h2 className="mt-2 text-[34px] font-black leading-[1.05] sm:text-[42px]">
              Everything a student needs, sorted by what you actually want.
            </h2>
          </div>
          <Link href="/opportunities" className="btn btn-ghost shrink-0">
            Browse all →
          </Link>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {CATEGORIES.map((c) => (
            <Link
              key={c.name}
              href={c.href}
              className="group relative overflow-hidden rounded-3xl border border-[var(--line)] bg-white p-6 transition duration-200 hover:-translate-y-1 hover:border-[var(--cobalt)]/35 hover:shadow-[0_22px_50px_rgba(11,18,32,0.1)]"
            >
              <span className="block h-1 w-10 rounded-full bg-[var(--cobalt)]" />
              <h3 className="mt-5 text-[19px] font-black leading-tight">{c.name}</h3>
              <p className="mt-2 max-w-[280px] text-[13px] leading-relaxed text-[var(--ink-soft)]">{c.desc}</p>
              <span
                className="mt-5 inline-flex items-center gap-1.5 text-[12.5px] font-black text-[var(--cobalt)]"
              >
                See what&apos;s open
                <span className="transition group-hover:translate-x-1">→</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* ---------------- FEATURED GRID ---------------- */}
      <section className="bg-white/60 py-20">
        <div className="container-x">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.2em] text-[var(--coral)]">
                Handpicked this week
              </p>
              <h2 className="mt-2 text-[34px] font-black leading-[1.05] sm:text-[42px]">
                Featured opportunities
              </h2>
              <p className="mt-3 max-w-lg text-[14px] text-[var(--ink-soft)]">
                Verified programs with real deadlines. Tap a card for the full document checklist and
                official link.
              </p>
            </div>
            <Link href="/opportunities" className="btn btn-ghost shrink-0">
              Browse all →
            </Link>
          </div>

          {showcase.length === 0 ? (
            <div className="card mt-10 p-10 text-center">
              <p className="text-sm text-[var(--ink-soft)]">
                The opportunity database is empty right now. Start the backend and run the seed command.
              </p>
            </div>
          ) : (
            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {showcase.map((op) => (
                <OpportunityCard key={op.id} op={op} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* ---------------- LATEST UPDATES ---------------- */}
      {newest.length > 0 && (
        <section className="container-x py-20">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-[11px] font-black uppercase tracking-[0.2em] text-[var(--cobalt)]">
                Recently added
              </p>
              <h2 className="mt-2 text-[30px] font-black leading-[1.05] sm:text-[36px]">
                Latest updates
              </h2>
              <p className="mt-3 max-w-lg text-[14px] text-[var(--ink-soft)]">
                Newly published opportunities, all in one place.
              </p>
            </div>
            <Link href="/opportunities?ordering=newest" className="btn btn-ghost shrink-0">
              See all updates →
            </Link>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {newest.map((op) => (
              <OpportunityCard key={op.id} op={op} compact />
            ))}
          </div>
        </section>
      )}

      {/* ---------------- HOW IT WORKS ---------------- */}
      <section className="container-x py-20">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.2em] text-[var(--violet)]">
              No stress, no confusion
            </p>
            <h2 className="mt-2 text-[34px] font-black leading-[1.05] sm:text-[42px]">
              Three steps from “where do I start?” to “I applied.”
            </h2>
            <p className="mt-4 max-w-md text-[14.5px] leading-relaxed text-[var(--ink-soft)]">
              Most students miss opportunities because the information is scattered. ScholarPulse keeps
              the deadline, the documents and the official link on one page.
            </p>
            <Link href="/register" className="btn btn-coral mt-7">
              Start with a free account
            </Link>
          </div>

          <div className="space-y-3.5">
            {[
              {
                n: "01",
                t: "Pick a filter that fits you",
                d: "Choose your level, study type and funding preference. The grid updates instantly.",
              },
              {
                n: "02",
                t: "Check the documents and deadline",
                d: "Every listing shows what to prepare and how many days are left before it closes.",
              },
              {
                n: "03",
                t: "Ask Pulse when you are unsure",
                d: "The guide answers scholarship questions only — types, documents, deadlines, eligibility.",
              },
            ].map((s) => (
              <div key={s.n} className="card flex items-start gap-5 p-5">
                <span className="shrink-0 text-[26px] font-black leading-none text-[var(--cobalt)]">
                  {s.n}
                </span>
                <div>
                  <h3 className="text-[16px] font-extrabold">{s.t}</h3>
                  <p className="mt-1 text-[13px] leading-relaxed text-[var(--ink-soft)]">{s.d}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- CHATBOT CALLOUT ---------------- */}
      <section className="container-x pb-20">
        <div className="relative overflow-hidden rounded-[36px] bg-[var(--ink)] px-6 py-14 text-white sm:px-12">
          <div className="hero-blob right-[-60px] top-[-100px] h-[320px] w-[320px] bg-[var(--cobalt)]" />
          <div className="hero-blob bottom-[-120px] left-[20%] h-[280px] w-[280px] bg-[var(--coral)]/70" />
          <div className="relative grid gap-10 lg:grid-cols-2 lg:items-center">
            <div>
              <span className="pill bg-[var(--mint)] text-[var(--ink)]">Scholarship guide · focused answers</span>
              <h2 className="mt-4 text-[32px] font-black leading-[1.05] sm:text-[40px]">
                Stuck on a question? Ask Pulse.
              </h2>
              <p className="mt-4 max-w-md text-[14.5px] leading-relaxed text-white/65">
                A focused scholarship guide that uses the live opportunity database — so when a
                deadline changes, its answers change too.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                {["Scholarship types", "Documents needed", "Deadlines", "Eligibility"].map((t) => (
                  <span key={t} className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[12px] font-semibold text-white/75">
                    {t}
                  </span>
                ))}
              </div>
            </div>

            <div className="rounded-3xl border border-white/15 bg-white/10 p-4 backdrop-blur-md">
              <div className="space-y-3">
                <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-[var(--cobalt)] px-4 py-3 text-[13px]">
                  What documents do I need for a masters scholarship?
                </div>
                <div className="max-w-[92%] rounded-2xl rounded-bl-md bg-white px-4 py-3 text-[13px] leading-relaxed text-[var(--ink)]">
                  Most masters applications want transcripts, a motivation letter, two references,
                  a passport copy and proof of English. For DAAD EPOS you also need proof of two
                  years&apos; work experience. Want me to list the full checklist?
                </div>
                <div className="flex gap-2">
                  <span className="rounded-full bg-white/12 px-3 py-1.5 text-[11px] font-semibold text-white/80">
                    Show upcoming deadlines
                  </span>
                  <span className="rounded-full bg-white/12 px-3 py-1.5 text-[11px] font-semibold text-white/80">
                    Masters only
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

    </>
  );
}
