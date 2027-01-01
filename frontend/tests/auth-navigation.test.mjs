import assert from "node:assert/strict";
import { test } from "node:test";
import { googleDestination, safeDestination } from "../lib/auth-navigation.ts";

test("reject external, backslash, control and auth-loop destinations", () => {
  for (const value of [null, [], "https://evil.test", "//evil.test", "/\\evil.test", "/\nevil", "/login", "/register?next=x", "/a/..//evil.test"]) {
    assert.equal(safeDestination(value), "/dashboard", String(value));
  }
});
test("keep legitimate local path, search and fragment", () => {
  assert.equal(safeDestination("/opportunities?kind=scholarship#results"), "/opportunities?kind=scholarship#results");
});
test("new Google accounts enter onboarding; returning users keep a safe target", () => {
  assert.equal(googleDestination("/dashboard/profile", true, "not_started"), "/onboarding?next=%2Fdashboard%2Fprofile");
  assert.equal(googleDestination("//evil.test", false, "skipped"), "/dashboard");
  assert.equal(googleDestination("/opportunities", false, "completed"), "/opportunities");
  assert.equal(googleDestination("/onboarding?next=%2Fopportunities", true, "not_started"), "/onboarding?next=%2Fopportunities");
  assert.equal(safeDestination("/onboarding?next=%2Fdashboard"), "/onboarding?next=%2Fdashboard");
});
