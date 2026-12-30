export type OnboardingStatus = "not_started" | "in_progress" | "skipped" | "completed";

export function destination(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") ||
      /[\\\x00-\x1f\x7f]/.test(next)) return "/dashboard";
  const url = new URL(next, "https://local.invalid");
  if (url.pathname.startsWith("//") || /^\/(login|register|onboarding)\/?$/i.test(url.pathname)) {
    return "/dashboard";
  }
  return url.pathname + url.search + url.hash;
}

export function afterSignup(next: unknown, status?: OnboardingStatus) {
  const target = destination(next);
  return status === "completed" ? target : `/onboarding?next=${encodeURIComponent(target)}`;
}
