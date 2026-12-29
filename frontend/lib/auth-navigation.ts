/** Never pass an untrusted return URL directly to the router. */
export function safeDestination(next: unknown): string {
  if (typeof next !== "string" || !next.startsWith("/") || next.startsWith("//") ||
      /[\\\x00-\x1f\x7f]/.test(next)) return "/dashboard";
  try {
    const url = new URL(next, "https://local.invalid");
    if (url.origin !== "https://local.invalid" || url.pathname.startsWith("//") ||
        /^\/(login|register)\/?$/i.test(url.pathname)) return "/dashboard";
    return url.pathname + url.search + url.hash;
  } catch {
    return "/dashboard";
  }
}

export function googleDestination(next: unknown, isNew: boolean, status: string): string {
  const target = safeDestination(next);
  if (target.split(/[?#]/)[0] === "/onboarding") return target;
  return isNew && status !== "completed"
    ? `/onboarding?next=${encodeURIComponent(target)}`
    : target;
}
