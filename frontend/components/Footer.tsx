import Link from "next/link";
import NewsletterForm from "./NewsletterForm";
import Logo from "./ui/Logo";

const COLUMNS = [
  {
    title: "Explore",
    links: [
      { href: "/opportunities", label: "All opportunities" },
      { href: "/opportunities?kind=scholarship", label: "Scholarships" },
      { href: "/opportunities?kind=exchange", label: "Exchange programs" },
      { href: "/opportunities?kind=tech", label: "Tech training" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/register", label: "Create account" },
      { href: "/login", label: "Log in" },
      { href: "/dashboard", label: "My dashboard" },
      { href: "/admin", label: "Team admin" },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="mt-24 bg-[var(--ink)] text-white">
      <div className="container-x grid gap-12 py-16 md:grid-cols-[1.4fr_1fr_1fr_1.3fr]">
        <div>
          <Logo inverted />
          <p className="mt-4 max-w-xs text-[15px] leading-relaxed text-white/60">
            A student-built hub for scholarships, exchange programs, tech training and graduate
            opportunities, for Ghanaian university students from Level 100 to 400.
          </p>
          <p className="mt-5 text-[13px] text-white/40">
            Always confirm details on the official provider page before applying.
          </p>
        </div>

        {COLUMNS.map((col) => (
          <div key={col.title}>
            <h4 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-white/40">{col.title}</h4>
            <ul className="mt-4 space-y-2.5 text-[15px] text-white/70">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="transition hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}

        <div>
          <h4 className="text-[13px] font-semibold uppercase tracking-[0.12em] text-white/40">Deadline alerts</h4>
          <p className="mt-4 text-[15px] text-white/60">
            A short email when new scholarships and deadlines are added. No spam.
          </p>
          <NewsletterForm />
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-x flex flex-col items-center justify-between gap-3 py-6 text-[13px] text-white/40 sm:flex-row">
          <p>© {new Date().getFullYear()} ScholarPulse. Built in Accra, Ghana.</p>
          <p>Scholarships · Exchange · Tech training · Graduate roles</p>
        </div>
      </div>
    </footer>
  );
}
