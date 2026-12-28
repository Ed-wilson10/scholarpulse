import type { ReactNode } from "react";

export type BadgeTone = "neutral" | "outline" | "accent" | "success" | "warning" | "danger" | "dark";

export default function Badge({
  tone = "neutral",
  className = "",
  children,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
}) {
  return <span className={`badge badge-${tone} ${className}`}>{children}</span>;
}
