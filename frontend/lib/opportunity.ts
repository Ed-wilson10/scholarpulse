import type { BadgeTone } from "@/components/ui/Badge";

export const KIND_LABEL: Record<string, string> = {
  scholarship: "Scholarship",
  exchange: "Exchange",
  tech: "Tech training",
  linkedin: "LinkedIn opportunity",
  internship: "Internship",
  graduate: "Graduate role",
};

export const FUNDING_LABEL: Record<string, string> = {
  full: "Fully funded",
  partial: "Partial funding",
  paid: "Paid",
  free: "Free",
  stipend: "Stipend",
};

export function fundingLabel(funding: string | undefined) {
  return (funding && FUNDING_LABEL[funding]) || "Stipend";
}

export type DeadlineTone = "neutral" | "closed" | "urgent" | "soon" | "normal";

export const DEADLINE_BADGE: Record<DeadlineTone, BadgeTone> = {
  neutral: "neutral",
  closed: "neutral",
  urgent: "danger",
  soon: "warning",
  normal: "success",
};

/** Works for full opportunities and the slimmer chat match cards. */
export function deadlineLabel(op: { deadline: string | null; days_left: number | null }): {
  text: string;
  tone: DeadlineTone;
} {
  if (!op.deadline) return { text: "Rolling", tone: "neutral" };
  const days = op.days_left ?? 0;
  const date = new Date(op.deadline).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  if (days < 0) return { text: `Closed ${date}`, tone: "closed" };
  if (days === 0) return { text: "Closes today", tone: "urgent" };
  if (days <= 14) return { text: `${days} days left`, tone: "urgent" };
  if (days <= 45) return { text: `${days} days left`, tone: "soon" };
  return { text: date, tone: "normal" };
}
