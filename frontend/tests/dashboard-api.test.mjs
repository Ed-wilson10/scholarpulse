import assert from "node:assert/strict";
import { test } from "node:test";
import { fetchAllOpportunities, fetchRecommendations } from "../lib/api.ts";

test("dashboard walks all pages, including saved items beyond page one", async () => {
  const original = globalThis.fetch;
  const requests = [];
  globalThis.fetch = async url => {
    requests.push(String(url));
    const page = new URL(url).searchParams.get("page");
    return Response.json({
      count: 2, previous: null, next: page === "1" ? "?page=2" : null,
      results: [{ slug: page === "1" ? "first" : "saved-on-page-two" }],
    });
  };
  try {
    assert.deepEqual((await fetchAllOpportunities()).map(item => item.slug), ["first", "saved-on-page-two"]);
    assert.equal(requests.length, 2);
  } finally { globalThis.fetch = original; }
});

test("a later-page failure is not silently reported as complete data", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async url => new URL(url).searchParams.get("page") === "1"
    ? Response.json({ results: [{ slug: "first" }], next: "?page=2" })
    : new Response("", { status: 503 });
  try { await assert.rejects(fetchAllOpportunities, /503/); }
  finally { globalThis.fetch = original; }
});

test("recommendations preserve server explanations and distinguish expiry from outage", async () => {
  const original = globalThis.fetch;
  const result = { count: 1, results: [{ opportunity: { slug: "test" }, score: 3, reasons: ["Matches your level: Level 400"] }] };
  try {
    globalThis.fetch = async () => Response.json(result);
    assert.deepEqual(await fetchRecommendations(), result);
    globalThis.fetch = async () => new Response("", { status: 401 });
    await assert.rejects(fetchRecommendations, /SESSION_EXPIRED/);
    globalThis.fetch = async () => new Response("", { status: 503 });
    await assert.rejects(fetchRecommendations, /unavailable/);
  } finally { globalThis.fetch = original; }
});
