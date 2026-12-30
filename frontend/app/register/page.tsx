import Link from "next/link";
import { Briefcase, Code2, GraduationCap, Plane } from "lucide-react";
import RegisterForm from "@/components/RegisterForm";
import GoogleSignIn from "@/components/GoogleSignIn";
import { destination } from "@/lib/onboarding";
import IconTile from "@/components/ui/IconTile";

export const metadata = { title: "Create account — ScholarPulse" };

const COVERS = [
  { icon: GraduationCap, text: "Scholarships for undergraduate and masters study" },
  { icon: Plane, text: "Exchange semesters in the US and Europe" },
  { icon: Code2, text: "Free tech training like AWS re/Start" },
  { icon: Briefcase, text: "Graduate roles and paid internships" },
];

export default async function RegisterPage({ searchParams }: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = destination((await searchParams).next);
  return (
    <div className="container-x grid gap-10 py-14 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
      <div className="card order-2 hidden p-10 lg:order-1 lg:block">
        <span className="badge badge-accent">Levels 100 to 400</span>
        <h2 className="mt-5 text-[28px] font-bold leading-[1.15] tracking-tight">
          Built around how students actually search.
        </h2>
        <p className="mt-4 text-[16px] leading-relaxed text-[var(--ink-soft)]">
          You should not need to scroll through five WhatsApp groups to find one working application link.
          Filter by your level, save what fits, and move on with your semester.
        </p>

        <ul className="mt-8 space-y-3">
          {COVERS.map((item) => (
            <li key={item.text} className="flex items-center gap-3.5">
              <IconTile icon={item.icon} size="sm" />
              <span className="text-[15px] font-medium">{item.text}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="order-1 mx-auto w-full max-w-[460px] lg:order-2">
        <p className="eyebrow">Join free</p>
        <h1 className="mt-2 text-[34px] font-bold leading-[1.08] tracking-[-0.02em]">Create your account</h1>
        <p className="mt-3 text-[16px] text-[var(--ink-soft)]">
          Takes less than a minute. No fees, no spam, no application promises.
        </p>

        <div className="card mt-7 p-6">
          <GoogleSignIn next={next} />
          <RegisterForm next={next} />
        </div>

        <p className="mt-5 text-center text-[15px] text-[var(--ink-soft)]">
          Already have an account?{" "}
          <Link href={`/login?next=${encodeURIComponent(next)}`} className="font-semibold text-[var(--cobalt)] hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}
