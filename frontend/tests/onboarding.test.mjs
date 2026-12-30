import test from "node:test";
import assert from "node:assert/strict";
import { afterSignup, destination } from "../lib/onboarding.ts";

test("keep the intended opportunity and filters across signup", () => {
  const path = "/opportunities?level=300&search=health%20law#results";
  assert.equal(afterSignup(path, "completed"), path);
  assert.equal(afterSignup(path, "not_started"), `/onboarding?next=${encodeURIComponent(path)}`);
  assert.equal(afterSignup(undefined), "/onboarding?next=%2Fdashboard");
});

test("reject external, ambiguous and looping destinations", () => {
  for (const value of ["//other.site", "https://other.site", "/\\other.site", "/\t/other.site",
    "/..//other.site", "/a/../onboarding?next=/", "/login", "/register", ["//other.site"]]) {
    assert.equal(destination(value), "/dashboard");
  }
});
