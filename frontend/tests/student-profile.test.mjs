import { test } from "node:test";
import assert from "node:assert/strict";
import { draftFrom, changesSince, validate, wasApplied } from "../lib/student-profile.ts";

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
