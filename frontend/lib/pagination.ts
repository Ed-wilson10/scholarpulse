/** Shared by the server request and URL-driven explorer. Invalid pages use page 1. */
export function opportunityPage(value: string | null | undefined): number {
  const page = Number(value);
  return Number.isSafeInteger(page) && page > 0 ? page : 1;
}
