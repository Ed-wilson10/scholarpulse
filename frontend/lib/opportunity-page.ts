import { SERVER_API_URL } from "./api";
import type { Opportunity, Paginated } from "./types";

export async function fetchOpportunityPage(
  params: URLSearchParams
): Promise<Paginated<Opportunity>> {
  const url = new URL(`${SERVER_API_URL}/opportunities/`);
  url.search = params.toString();
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Failed to load opportunities: ${response.status}`);
  }
  return response.json();
}
