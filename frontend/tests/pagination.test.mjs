import assert from "node:assert/strict";
import { test } from "node:test";
import { opportunityPage } from "../lib/pagination.ts";

for (const [raw, expected] of [
  [undefined, 1], [null, 1], ["", 1], ["1", 1], ["2", 2], ["02", 2],
  ["0002", 2], [" 02 ", 2], ["0", 1], ["00", 1], ["-2", 1],
  ["2.5", 1], ["2.0", 2], ["2e0", 2], ["+2", 2], ["0x2", 2],
  ["Infinity", 1], ["NaN", 1], ["words", 1], ["9007199254740992", 1],
]) {
  test(`page ${JSON.stringify(raw)} normalizes to ${expected}`, () => {
    assert.equal(opportunityPage(raw), expected);
  });
}

test("server API page and explorer label agree for leading zeroes", () => {
  const raw = "02";
  const api = new URLSearchParams({ page: String(opportunityPage(raw)) });
  assert.equal(api.get("page"), "2");
  assert.equal(`Page ${opportunityPage(raw)}`, "Page 2");
});
