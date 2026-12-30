import Link from "next/link";
import { BellRing, Bookmark, Check, Filter, Sparkles } from "lucide-react";
import LoginForm from "@/components/LoginForm";
import GoogleSignIn from "@/components/GoogleSignIn";

export const metadata = { title: "Log in — ScholarPulse" };

const PERKS = [
  { icon: Bookmark, text: "Save scholarships and come back to them later" },
  { icon: Filter, text: "See only the opportunities your level qualifies for" },
  { icon: Sparkles, text: "Ask Pulse about documents and deadlines" },
  { icon: BellRing, text: "Get a short email before things close" },
];

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;

  return (
    <div className="container-x grid gap-10 py-14 lg:grid-cols-[1fr_0.85fr] lg:items-center">
      <div className="mx-auto w-full max-w-[420px]">
        <p className="eyebrow">Welcome back</p>
        <h1 className="mt-2 text-[34px] font-bold leading-[1.08] tracking-[-0.02em]">Log in to ScholarPulse</h1>
        <p className="mt-3 text-[16px] text-[var(--ink-soft)]">
          Pick up your saved opportunities and deadline reminders where you left off.
        </p>

        <div className="card mt-7 p-6">
          <GoogleSignIn next={next || "/dashboard"} />
          <LoginForm next={next || "/dashboard"} />
        </div>

        <p className="mt-5 text-center text-[15px] text-[var(--ink-soft)]">
          New here?{" "}
          <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className="font-semibold text-[var(--cobalt)] hover:underline">
            Create a free account
          </Link>
        </p>
      </div>

      <div className="hidden rounded-[24px] bg-[var(--ink)] p-10 text-white lg:block">
        <span className="badge !rounded-full bg-white/10 !px-3 !py-1.5 text-white/80">
          <Check size={13} aria-hidden="true" /> Free for every student
        </span>
        <h2 className="mt-5 text-[28px] font-bold leading-[1.15] tracking-tight">
          One account. Every deadline in one place.
        </h2>
        <ul className="mt-8 space-y-4">
          {PERKS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3.5 text-[15px] text-white/75">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-white/[0.08] text-white">
                <Icon size={17} aria-hidden="true" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
