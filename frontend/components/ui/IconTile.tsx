import type { LucideIcon } from "lucide-react";

type Tone = "accent" | "neutral" | "success" | "warning" | "danger" | "dark";
type Size = "sm" | "md" | "lg";

const ICON_SIZE: Record<Size, number> = { sm: 16, md: 19, lg: 22 };

export default function IconTile({
  icon: Icon,
  tone = "accent",
  size = "md",
  className = "",
}: {
  icon: LucideIcon;
  tone?: Tone;
  size?: Size;
  className?: string;
}) {
  const toneClass = tone === "accent" ? "" : `icon-tile-${tone}`;
  const sizeClass = size === "md" ? "" : `icon-tile-${size}`;
  return (
    <span className={`icon-tile ${toneClass} ${sizeClass} ${className}`} aria-hidden="true">
      <Icon size={ICON_SIZE[size]} strokeWidth={2} />
    </span>
  );
}
