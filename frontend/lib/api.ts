import type { Opportunity, Paginated } from "./types";

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000/api";

export const SERVER_API_URL =
  process.env.API_INTERNAL_URL || "http://127.0.0.1:8000/api";

const FETCH_OPTS: RequestInit = { cache: "no-store" };

async function get<T>(path: string, base = API_URL): Promise<T> {
  const res = await fetch(`${base}${path}`, FETCH_OPTS);
  if (!res.ok) throw new Error(`Request failed: ${res.status}`);
  return res.json();
}

export function unwrap<T>(data: T[] | Paginated<T>): T[] {
  return Array.isArray(data) ? data : data.results;
}

export async function fetchOpportunitiesServer(params = ""): Promise<Opportunity[]> {
  try {
    const data = await get<Opportunity[] | Paginated<Opportunity>>(
      `/opportunities/${params}`,
      SERVER_API_URL
    );
    return unwrap(data);
  } catch {
    return [];
  }
}

export async function fetchOpportunities(params = "", base = API_URL): Promise<Opportunity[]> {
  const data = await get<Opportunity[] | Paginated<Opportunity>>(`/opportunities/${params}`, base);
  return unwrap(data);
}

export async function fetchOpportunity(slug: string, base = SERVER_API_URL) {
  return get<import("./types").OpportunityDetail>(`/opportunities/${slug}/`, base);
}

export async function postChat(message: string) {
  const res = await fetch(`${API_URL}/chat/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message }),
  });
  if (!res.ok) throw new Error("The assistant is unavailable right now.");
  return res.json();
}

export async function subscribe(email: string) {
  const res = await fetch(`${API_URL}/newsletter/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email }),
  });
  return res.ok;
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("sp_access");
}

/** Stable account-session identity while the short-lived access token refreshes. */
export function getSessionKey(): string | null {
  const access = getToken();
  return access ? localStorage.getItem("sp_refresh") || access : null;
}

export function setTokens(access: string, refresh?: string) {
  localStorage.setItem("sp_access", access);
  if (refresh) localStorage.setItem("sp_refresh", refresh);
  else localStorage.removeItem("sp_refresh");
  window.dispatchEvent(new Event("sp-auth"));
}

export function clearTokens() {
  localStorage.removeItem("sp_access");
  localStorage.removeItem("sp_refresh");
  window.dispatchEvent(new Event("sp-auth"));
}

let pendingRefresh: { token: string; promise: Promise<string | null> } | null = null;

async function refreshAccess(): Promise<string | null> {
  const refresh = localStorage.getItem("sp_refresh");
  if (!refresh) return null;
  if (pendingRefresh?.token === refresh) return pendingRefresh.promise;
  const promise = (async () => {
    const response = await fetch(`${API_URL}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    });
    // An old request must never restore a session after logout or account switching.
    if (localStorage.getItem("sp_refresh") !== refresh) return null;
    if (response.status === 401 || response.status === 400) {
      clearTokens();
      return null;
    }
    if (!response.ok) throw new Error("Session refresh is unavailable. Please try again.");
    const data = await response.json();
    if (typeof data.access !== "string" || !data.access) throw new Error("Invalid session response.");
    if (localStorage.getItem("sp_refresh") !== refresh) return null;
    // Token rotation isn't an account change; don't remount an in-progress profile form.
    localStorage.setItem("sp_access", data.access);
    if (typeof data.refresh === "string") localStorage.setItem("sp_refresh", data.refresh);
    return data.access as string;
  })();
  pendingRefresh = { token: refresh, promise };
  try { return await promise; }
  finally { if (pendingRefresh?.promise === promise) pendingRefresh = null; }
}

export async function authFetch(path: string, options: RequestInit = {}) {
  const send = (token: string | null) => {
    const headers = new Headers(options.headers);
    if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
    if (token) headers.set("Authorization", `Bearer ${token}`);
    return fetch(`${API_URL}${path}`, {
    ...options,
      headers,
    });
  };
  // A retry must stay inside the login that started this request.
  const session = getSessionKey();
  const token = getToken();
  const response = await send(token);
  if (response.status !== 401 || !token || options.signal?.aborted) return response;
  if (getSessionKey() !== session) return response;
  const current = getToken();
  if (!current) return response;
  const refreshed = current !== token ? current : await refreshAccess();
  if (!refreshed || options.signal?.aborted || getSessionKey() !== session) return response;
  return send(refreshed);
}

export async function googleSignIn(credential: string) {
  const response = await fetch(`${API_URL}/auth/google/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ credential }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const messages: Record<number, string> = {
      401: "Google sign-in expired or could not be verified. Please try again.",
      403: "This account cannot sign in. Contact the site administrator.",
      409: "An account already uses this email. Please use your password to sign in.",
      503: "Google sign-in is unavailable. Use your email and password or try again later.",
    };
    throw new Error(messages[response.status] || "Google sign-in failed. Please try again.");
  }
  if (typeof data.access !== "string" || typeof data.refresh !== "string" ||
      typeof data.is_new_user !== "boolean" || typeof data.onboarding_status !== "string") {
    throw new Error("Google sign-in returned an invalid session. Please try again.");
  }
  return data as { access: string; refresh: string; is_new_user: boolean; onboarding_status: string };
}

export async function logout() {
  const refresh = localStorage.getItem("sp_refresh");
  clearTokens();
  if (!refresh) return;
  const response = await fetch(`${API_URL}/auth/logout/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refresh }),
  });
  if (!response.ok && response.status !== 400) throw new Error("Remote sign-out could not be confirmed.");
}

export async function login(email: string, password: string) {
  const res = await fetch(`${API_URL}/auth/login/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: email, password }),
  });
  if (!res.ok) throw new Error("Wrong email or password.");
  const data = await res.json();
  setTokens(data.access, data.refresh);
  return data;
}

export async function register(payload: Record<string, string>) {
  const res = await fetch(`${API_URL}/auth/register/`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const first = Object.values(body)[0];
    throw new Error(Array.isArray(first) ? String(first[0]) : "Could not create your account.");
  }
  return res.json();
}

export async function fetchMe() {
  const res = await authFetch("/auth/me/");
  if (!res.ok) return null;
  return res.json();
}

/** Walk every page so saved items and deadline totals aren't limited to page one. */
export async function fetchAllOpportunities(): Promise<Opportunity[]> {
  const items: Opportunity[] = [];
  let page = 1;
  while (true) {
    const data = await get<Opportunity[] | Paginated<Opportunity>>(`/opportunities/?page=${page}`);
    items.push(...unwrap(data));
    if (Array.isArray(data) || !data.next) return items;
    page += 1;
  }
}

export async function fetchRecommendations(): Promise<import("./types").Recommendations> {
  const response = await authFetch("/recommendations/");
  if (response.status === 401) throw new Error("SESSION_EXPIRED");
  if (!response.ok) throw new Error("Recommendations are unavailable. Please try again.");
  return response.json();
}
