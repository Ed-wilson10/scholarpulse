import { test } from "node:test";
import assert from "node:assert/strict";
import { draftFrom, changesSince, missingFields, validate, wasApplied } from "../lib/student-profile.ts";

test("missing fields follow server order and link only to editable fields", () => {
  assert.deepEqual(missingFields({}), []);
  assert.deepEqual(missingFields({ missing_fields: ["nationality", "phone", "constructor", "gpa"] }),
    ["nationality", "gpa"]);
});

test("scores respect the API decimal precision and range", () => {
  const draft = draftFrom({ gpa: 999.99, grading_scale: 999.99 });
  assert.deepEqual(validate(draft), {});
  for (const value of ["1000", "3.123", "0x4", "1e2"]) {
    assert.ok(validate({ ...draft, gpa: value }).gpa);
    assert.ok(validate({ ...draft, grading_scale: value }).grading_scale);
  }
});

test("validate text and preference limits after trimming and deduplication", () => {
  const answers = Array.from({ length: 30 }, (_, i) => `Topic ${i}`).join(",");
  const draft = draftFrom({ programme: "a".repeat(160) });
  assert.deepEqual(validate({ ...draft, interests: `${answers}, Topic 0` }), {});
  assert.ok(validate({ ...draft, interests: `${answers},extra` }).interests);
  assert.ok(validate({ ...draft, preferred_destinations: "a".repeat(81) }).preferred_destinations);
  assert.ok(validate({ ...draft, programme: `${draft.programme}x` }).programme);
});

test("partial updates omit unchanged fields and server-owned progress", () => {
  const saved = draftFrom({ university: "UCC", interests: ["Arts"], completion_percentage: 35 });
  assert.deepEqual(changesSince(saved, { ...saved, interests: "Arts, Law, , Arts" }), {
    interests: ["Arts", "Law"],
  });
  assert.deepEqual(changesSince(saved, { ...saved, interests: "" }), { interests: [] });
});

test("GPA accepts zero, checks scale and supports clearing", () => {
  const draft = draftFrom({ gpa: 0, grading_scale: 4 });
  assert.deepEqual(validate(draft), {});
  assert.ok(validate({ ...draft, gpa: "4.1" }).gpa);
  assert.ok(validate({ ...draft, gpa: "-1" }).gpa);
  assert.ok(validate({ ...draft, grading_scale: "" }).grading_scale);
  assert.deepEqual(changesSince(draft, draftFrom({})), { gpa: null, grading_scale: null });
});

test("detect ignored edits and allow equivalent decimal representations", () => {
  assert.equal(wasApplied({}, { interests: [] }), false);
  assert.equal(wasApplied({ level: "300" }, { level: "400" }), false);
  assert.equal(wasApplied({ gpa: "3.50" }, { gpa: 3.5 }), true);
  assert.equal(wasApplied({ gpa: null }, { gpa: 0 }), false);
});
