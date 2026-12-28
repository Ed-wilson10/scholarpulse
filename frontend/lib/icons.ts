import {
  Briefcase,
  Code2,
  GraduationCap,
  Laptop,
  Plane,
  type LucideIcon,
} from "lucide-react";

/** One icon per opportunity kind, shared by cards, the chat and the home page. */
export const KIND_ICON: Record<string, LucideIcon> = {
  scholarship: GraduationCap,
  exchange: Plane,
  tech: Code2,
  linkedin: Briefcase,
  graduate: Briefcase,
  internship: Laptop,
};

export function kindIcon(kind: string | undefined): LucideIcon {
  return (kind && KIND_ICON[kind]) || GraduationCap;
}
