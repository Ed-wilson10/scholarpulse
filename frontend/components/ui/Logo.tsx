/** ScholarPulse mark: a rounded square holding a pulse line. */
export function LogoMark({ size = 34, className = "" }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="9" fill="var(--cobalt)" />
      <path
        d="M6 17h5l2.5-6 4 11 3-8 1.5 3H26"
        stroke="white"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function Logo({ inverted = false }: { inverted?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className={`text-[18px] font-bold tracking-tight ${inverted ? "text-white" : "text-[var(--ink)]"}`}>
        ScholarPulse
      </span>
    </span>
  );
}
