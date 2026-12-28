import type { LucideIcon } from "lucide-react";
import IconTile from "./IconTile";

export default function StatTile({
  icon,
  label,
  value,
  tone = "accent",
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: number | string;
  tone?: "accent" | "neutral" | "success" | "warning" | "danger";
  hint?: string;
}) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[14px] font-medium text-[var(--ink-soft)]">{label}</p>
        <IconTile icon={icon} tone={tone} size="sm" />
      </div>
      <p className="mt-2 text-[30px] font-bold leading-none tracking-tight">{value}</p>
      {hint && <p className="mt-2 text-[13px] text-[var(--muted)]">{hint}</p>}
    </div>
  );
}
