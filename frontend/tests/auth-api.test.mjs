import assert from "node:assert/strict";
import { test } from "node:test";
import { authFetch, getSessionKey, googleSignIn, logout } from "../lib/api.ts";

test("session lifecycle and Google API contract", async t => {
  const original = { fetch: globalThis.fetch, window: globalThis.window, storage: globalThis.localStorage };
  const storage = new Map();
  globalThis.window = { dispatchEvent() {} };
  globalThis.localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key),
  };
  const session = () => { storage.set("sp_access", "old"); storage.set("sp_refresh", "refresh"); };
  try {
    await t.test("parallel 401 requests share one refresh and retry", async () => {
      session();
      const identity = getSessionKey();
      let refreshes = 0;
      globalThis.fetch = async (url, options) => {
        if (String(url).endsWith("/auth/refresh/")) {
          refreshes++;
          await Promise.resolve();
          return Response.json({ access: "fresh" });
        }
        return options.headers.get("Authorization") === "Bearer fresh"
          ? Response.json({ ok: true }) : new Response("", { status: 401 });
      };
      const responses = await Promise.all([authFetch("/auth/me/"), authFetch("/recommendations/")]);
      assert.ok(responses.every(response => response.ok));
      assert.equal(refreshes, 1);
      assert.equal(storage.get("sp_access"), "fresh");
      assert.equal(getSessionKey(), identity, "profile edits must survive access-token refresh");
    });
    await t.test("invalid refresh clears tokens without retry loops", async () => {
      session();
      let requests = 0;
      globalThis.fetch = async () => { requests++; return new Response("", { status: 401 }); };
      assert.equal((await authFetch("/auth/me/")).status, 401);
      assert.equal(storage.size, 0);
      assert.equal(requests, 2);
    });
    await t.test("refresh outage preserves session for a later retry", async () => {
      session();
      globalThis.fetch = async url => new Response("", { status: String(url).endsWith("/auth/refresh/") ? 503 : 401 });
      await assert.rejects(() => authFetch("/auth/me/"), /unavailable/);
      assert.equal(storage.get("sp_refresh"), "refresh");
    });
    await t.test("account switch before a delayed 401 never retries under the new login", async () => {
      session();
      let finishFirst;
      const firstResponse = new Promise(resolve => { finishFirst = resolve; });
      const requests = [];
      globalThis.fetch = async (url, options) => {
        requests.push({
          url: String(url),
          method: options.method || "GET",
          auth: options.headers.get("Authorization"),
        });
        if (requests.length === 1) return firstResponse;
        return Response.json({ ok: true });
      };
      const pending = authFetch("/auth/me/", {
        method: "PATCH",
        body: JSON.stringify({ first_name: "Changed" }),
      });
      storage.set("sp_access", "other-access");
      storage.set("sp_refresh", "other-refresh");
      finishFirst(new Response("", { status: 401 }));
      const response = await pending;
      assert.equal(response.status, 401);
      assert.equal(requests.length, 1);
      assert.equal(requests[0].method, "PATCH");
      assert.equal(requests[0].auth, "Bearer old");
      assert.equal(storage.get("sp_access"), "other-access");
      assert.equal(storage.get("sp_refresh"), "other-refresh");
    });
    await t.test("account switch during refresh never retries under the new login", async () => {
      session();
      let releaseRefresh;
      let refreshStarted;
      const waiting = new Promise(resolve => { refreshStarted = resolve; });
      const requests = [];
      globalThis.fetch = async (url, options) => {
        requests.push({ url: String(url), auth: new Headers(options.headers).get("Authorization") });
        if (String(url).endsWith("/auth/refresh/")) {
          refreshStarted();
          return new Promise(resolve => { releaseRefresh = resolve; });
        }
        return new Response("", { status: 401 });
      };
      const pending = authFetch("/auth/me/", { method: "PATCH" });
      await waiting;
      storage.set("sp_access", "other-access");
      storage.set("sp_refresh", "other-refresh");
      releaseRefresh(Response.json({ access: "old-refreshed" }));
      assert.equal((await pending).status, 401);
      assert.equal(requests.length, 2);
      assert.equal(requests[1].auth, null);
      assert.equal(storage.get("sp_access"), "other-access");
      assert.equal(storage.get("sp_refresh"), "other-refresh");
    });
    await t.test("logout during refresh cannot restore the old session", async () => {
      session();
      let release, started;
      const waiting = new Promise(resolve => { started = resolve; });
      globalThis.fetch = async url => {
        if (String(url).endsWith("/auth/refresh/")) {
          started();
          return new Promise(resolve => { release = resolve; });
        }
        return new Response("", { status: 401 });
      };
      const request = authFetch("/auth/me/");
      await waiting;
      storage.clear();
      release(Response.json({ access: "must-not-return" }));
      assert.equal((await request).status, 401);
      assert.equal(storage.size, 0);
    });
    await t.test("Google conflicts and malformed responses never persist tokens", async () => {
      storage.clear();
      globalThis.fetch = async () => new Response("{}", { status: 409 });
      await assert.rejects(() => googleSignIn("example-credential"), /password/);
      globalThis.fetch = async () => Response.json({ access: "incomplete" });
      await assert.rejects(() => googleSignIn("example-credential"), /invalid session/);
      assert.equal(storage.size, 0);
    });
    await t.test("logout clears local tokens even if server revocation fails", async () => {
      session();
      globalThis.fetch = async () => { throw new Error("offline"); };
      await assert.rejects(logout, /offline/);
      assert.equal(storage.size, 0);
    });
  } finally {
    globalThis.fetch = original.fetch;
    globalThis.window = original.window;
    globalThis.localStorage = original.storage;
  }
});
