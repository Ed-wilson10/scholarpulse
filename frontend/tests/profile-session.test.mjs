import assert from "node:assert/strict";
import { test } from "node:test";
import { getSessionKey, setTokens, clearTokens } from "../lib/api.ts";

test("profile identity survives access refresh but changes on account switch or logout", t => {
  const data = new Map();
  const { window, localStorage } = globalThis;
  t.after(() => Object.assign(globalThis, { window, localStorage }));
  globalThis.window = new EventTarget();
  globalThis.localStorage = {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  };
  setTokens("access1", "refresh1");
  const initial = getSessionKey();
  assert.ok(initial);
  data.set("sp_access", "renewed");
  assert.equal(getSessionKey(), initial);
  setTokens("access2", "refresh2");
  assert.notEqual(getSessionKey(), initial);
  setTokens("access3");
  assert.equal(getSessionKey(), "access3");
  assert.equal(data.has("sp_refresh"), false);
  clearTokens();
  assert.equal(getSessionKey(), null);
});
