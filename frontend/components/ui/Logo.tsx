/** A graduation cap above the pulse: learning and opportunity, together. */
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
      <path d="M11 12v4c3 2 7 2 10 0v-4" fill="#111827" stroke="#BFDBFE" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="m7 10 9-4 9 4-9 4-9-4Z" fill="#111827" stroke="#BFDBFE" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="m16 10 8 1v6m-1 2 1-2 1 2" stroke="#FBBF24" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      <path
        d="M5 23h6l2-4 4 8 3-6 2 2h5"
        stroke="white"
        strokeWidth="1.9"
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
