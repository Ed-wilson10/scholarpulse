import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import IconTile from "./IconTile";

export default function EmptyState({
  icon,
  title,
  children,
  action,
  className = "",
}: {
  icon: LucideIcon;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={`card flex flex-col items-center px-6 py-12 text-center ${className}`}>
      <IconTile icon={icon} tone="neutral" size="lg" />
      <h2 className="mt-4 text-[19px] font-bold">{title}</h2>
      {children && (
        <div className="mt-2 max-w-md text-[15px] leading-relaxed text-[var(--ink-soft)]">{children}</div>
      )}
      {action && <div className="mt-6 flex flex-wrap justify-center gap-2.5">{action}</div>}
    </div>
  );
}
