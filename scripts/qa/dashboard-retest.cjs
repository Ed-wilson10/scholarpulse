// Run against a disposable, seeded local database. Requires Playwright.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const web = process.env.QA_BASE_URL || "http://localhost:3000";
const api = process.env.QA_API_URL || "http://127.0.0.1:8000/api";
const sessions = process.argv.includes("--sessions"); // Requires SCRUM-9

async function run() {
  for (const url of [web, api]) {
    assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname),
      "Only run this fixture against local servers");
  }
  const browser = await chromium.launch({ channel: process.env.QA_CHANNEL });
  try {
    for (const width of [375, 390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 844 } });
      page.setDefaultTimeout(8000);
      const email = `dashboard-${Date.now()}@example.com`;
      const password = require("node:crypto").randomUUID();
      const reg = await page.request.post(`${api}/auth/register/`, {
        data: { email, password, first_name: "Student", last_name: "Test" },
      });
      assert.ok(reg.ok(), `registration: ${reg.status()}`);
      const login = await page.request.post(`${api}/auth/login/`, {
        data: { username: email, password },
      });
      assert.ok(login.ok());
      const { access, refresh } = await login.json();
      await page.goto(`${web}/login`);
      await page.evaluate(([a, r]) => {
        localStorage.setItem("sp_access", a);
        localStorage.setItem("sp_refresh", r);
      }, [sessions ? "expired" : access, refresh]);
      for (const missing of [false, true]) {
        if (missing) {
          const response = await page.request.patch(`${api}/auth/me/`, {
            headers: { Authorization: `Bearer ${access}` },
            data: { profile: { university: "", level: "" } },
          });
          assert.ok(response.ok(), `profile: ${response.status()}`);
          assert.equal((await response.json()).profile.completion_percentage, 0);
        }
        await page.goto(`${web}/dashboard`);
        await page.getByText("Deadline watchlist").waitFor();
        await page.getByText(/Why this matches|No matches yet/).first().waitFor();
        await page.evaluate(() => document.fonts.ready);
        const actual = await page.evaluate(() => document.documentElement.scrollWidth);
        console.log({ width, missing, actual });
        assert.equal(actual, width);
      }
      if (sessions) {
        assert.notEqual(await page.evaluate(() => localStorage.getItem("sp_access")), "expired");
        await page.locator(width < 1024 ? '[aria-label="Open menu"]' : '[aria-haspopup="menu"]').first().click();
        const logout = page.waitForResponse(r => r.url().endsWith("/auth/logout/") && r.request().method() === "POST");
        await page.getByText("Sign out", { exact: true }).filter({ visible: true }).click();
        assert.equal((await logout).status(), 200);
        const retry = await page.request.post(`${api}/auth/refresh/`, { data: { refresh } });
        assert.equal(retry.status(), 401);
        console.log("Automatic refresh and server revocation passed", width);
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
