/*
 * SCRUM-15 end-to-end QA automation for onboarding, auth, profiles and matching.
 *
 * Prerequisites:
 *   1. A fresh migrated and seeded Django backend:
 *        python manage.py migrate && python manage.py seed
 *   2. A fresh production frontend build pointed at that backend:
 *        NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api npm run build && npm run start
 *   3. Node 22+, playwright-core and a local Chrome/Chromium binary.
 *
 * Environment overrides:
 *   QA_BASE_URL (default http://localhost:3000)
 *   QA_API_URL  (default http://127.0.0.1:8000/api)
 *   CHROME_PATH (auto-detects common Chrome paths when omitted)
 *   QA_OUT      (JSON results path; defaults to ./scrum-15-qa-results-<tag>.json)
 *   QA_TAG      (unique fixture email prefix; defaults to s15<timestamp>)
 *   PLAYWRIGHT_CORE (module name/path if playwright-core is not resolvable from cwd)
 *
 * Fixture expectations are derived from /api/opportunities/?open=open where possible,
 * but the seeded reason/title assertions still assume the repository seed data.
 * On main 7d64d92 this script is expected to exit 1 because dashboard pages overflow
 * horizontally at 390px/375px (see docs/qa-scrum-15.md, DEF-01).
 */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

function loadChromium() {
  const names = [process.env.PLAYWRIGHT_CORE, 'playwright-core'].filter(Boolean);
  const requireCwd = createRequire(path.join(process.cwd(), 'package.json'));
  const requireHere = createRequire(import.meta.url);
  for (const name of names) {
    for (const req of [requireCwd, requireHere]) {
      try { return req(name).chromium; } catch {}
    }
  }
  throw new Error('Install playwright-core (for example: npm install --no-save playwright-core) or set PLAYWRIGHT_CORE.');
}
const chromium = loadChromium();

const BASE = process.env.QA_BASE_URL || 'http://localhost:3000';
const API = process.env.QA_API_URL || 'http://127.0.0.1:8000/api';
const EXE = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean).find(candidate => fs.existsSync(candidate));
const TAG = process.env.QA_TAG || `s15${Date.now()}`;
const PASSWORD = 'Student12345!';
const OUT = process.env.QA_OUT || path.join(process.cwd(), `scrum-15-qa-results-${TAG}.json`);

const out = {
  tag: TAG,
  startedAt: new Date().toISOString(),
  base: BASE,
  api: API,
  viewports: {},
  apiChecks: [],
  findings: [],
  issues: [],
};
const save = () => fs.writeFileSync(OUT, JSON.stringify(out, null, 2));

async function api(path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
  });
  let body = null;
  try { body = await res.json(); } catch {}
  return { status: res.status, ok: res.ok, body };
}

async function apiRegisterAndLogin(email, first, last, university, level) {
  const reg = await api('/auth/register/', {
    method: 'POST',
    body: JSON.stringify({
      email, password: PASSWORD, first_name: first, last_name: last,
      university, level,
    }),
  });
  if (reg.status !== 201) throw new Error(`register ${email} -> ${reg.status} ${JSON.stringify(reg.body)}`);
  const login = await api('/auth/login/', {
    method: 'POST',
    body: JSON.stringify({ username: email, password: PASSWORD }),
  });
  if (login.status !== 200) throw new Error(`login ${email} -> ${login.status}`);
  return { user: reg.body, access: login.body.access, refresh: login.body.refresh };
}

async function patchMe(access, profile) {
  const r = await api('/auth/me/', {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${access}` },
    body: JSON.stringify({ profile }),
  });
  if (r.status !== 200) throw new Error(`patch me -> ${r.status} ${JSON.stringify(r.body)}`);
  return r.body;
}

const openListings = [];
{
  let nextUrl = `${API}/opportunities/?open=open&page=1`;
  while (nextUrl) {
    const response = await fetch(nextUrl);
    if (!response.ok) throw new Error(`Could not load open listings: ${response.status} ${nextUrl}`);
    const page = await response.json();
    openListings.push(...page.results);
    nextUrl = page.next;
  }
}
const expectedOpen = openListings.length;
const expectedScholarships = openListings.filter(op => op.kind === 'scholarship').length;
const expected400 = openListings.filter(op => (op.levels || []).includes('400')).length;
const expected200 = openListings.filter(op => (op.levels || []).includes('200')).length;
out.fixtures = { expectedOpen, expectedScholarships, expected400, expected200 };

async function runViewport(name, contextOptions) {
  const vp = { name, checks: [], expectedFailures: [], consoleErrors: [], pageErrors: [], badResponses: [], overflow: [] };
  out.viewports[name] = vp;

  function check(cond, label, details = '') {
    const pass = !!cond;
    vp.checks.push({ label, pass, details });
    if (!pass) out.issues.push(`[${name}] ${label}${details ? ` â€” ${details}` : ''}`);
    console.log(`[${name}] ${pass ? 'PASS' : 'FAIL'} ${label}${details ? ` :: ${details}` : ''}`);
    return pass;
  }

  const browser = await chromium.launch({ ...(EXE ? { executablePath: EXE } : {}), headless: true });
  const context = await browser.newContext(contextOptions);

  async function checkOverflow(page, label, allow = 1) {
    const dims = await page.evaluate(() => {
      const de = document.documentElement;
      const cw = de.clientWidth;
      const sw = de.scrollWidth;
      let offenders = [];
      if (sw > cw + 1) {
        for (const el of document.querySelectorAll('main *')) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.right > cw + 0.5) {
            offenders.push({
              tag: el.tagName,
              cls: String(el.className).slice(0, 100),
              left: Math.round(r.left * 10) / 10,
              right: Math.round(r.right * 10) / 10,
              width: Math.round(r.width * 10) / 10,
            });
            if (offenders.length >= 8) break;
          }
        }
      }
      return {
        sw, cw, iw: window.innerWidth,
        vv: Math.round((window.visualViewport?.width || 0) * 10) / 10,
        offenders,
      };
    });
    const pass = dims.sw <= dims.cw + allow;
    vp.overflow.push({ label, ...dims, pass });
    check(pass, `No horizontal overflow: ${label}`, `scrollWidth=${dims.sw} clientWidth=${dims.cw} innerWidth=${dims.iw}`);
    if (!pass && dims.offenders.length) {
      console.log(`[${name}] OVERFLOW OFFENDERS ${label}: ${JSON.stringify(dims.offenders.slice(0, 4))}`);
    }
  }

  function track(page, tag) {
    page.on('console', m => {
      if (m.type() === 'error') vp.consoleErrors.push(`${tag}: ${m.text()}`);
    });
    page.on('pageerror', e => vp.pageErrors.push(`${tag}: ${String(e)}`));
    page.on('response', r => {
      if (r.status() >= 400) vp.badResponses.push(`${tag}: ${r.status()} ${r.url()}`);
    });
  }

  async function signOutUi(page) {
    if (name === 'mobile') {
      const openBtn = page.locator('header button[aria-label="Open menu"]');
      await openBtn.click();
      await page.locator('header').getByRole('button', { name: 'Sign out', exact: true }).click();
    } else {
      const acct = page.locator('header button[aria-haspopup="menu"]').first();
      await acct.click();
      await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
    }
    await page.waitForFunction(() => !localStorage.getItem('sp_access') && !localStorage.getItem('sp_refresh'));
    await page.waitForFunction(() => {
      const header = document.querySelector('header');
      return !!header && /Log in|Create free account/.test(header.textContent || '');
    });
  }

  async function progressValue(page, selector) {
    return page.locator(selector).evaluate(el => Number(el.value));
  }
  async function getMe(access, suffix = '') {
    return api(`/auth/me/${suffix}`, { headers: { Authorization: `Bearer ${access}` } });
  }
  async function getRecs(access, suffix = '') {
    return api(`/recommendations/${suffix}`, { headers: { Authorization: `Bearer ${access}` } });
  }

  // ============================================================ A. Discovery recheck
  {
    const page = await context.newPage();
    track(page, 'discovery');
    let resp = await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    check(resp.status() === 200, 'Home loads HTTP 200', String(resp.status()));
    await page.waitForSelector('h1');
    const h1 = (await page.locator('h1').first().innerText()).replace(/\s+/g, ' ').trim();
    check(/Find the right scholarship for your future/i.test(h1), 'Home H1 is rendered', h1);
    await checkOverflow(page, 'home');
    const slides = await page.locator('[data-hero-slide]').count();
    const heroButtons = await page.locator('[aria-label^="Show hero image"]').count();
    check(slides >= 4 && heroButtons >= 4, 'Hero carousel has 4 slides and controls', `slides=${slides} buttons=${heroButtons}`);
    if (await page.locator('[aria-label^="Show hero image 2"]').count()) {
      const btn2 = page.locator('[aria-label^="Show hero image 2"]').first();
      await btn2.scrollIntoViewIfNeeded();
      await btn2.click({ force: true });
      await page.waitForTimeout(250);
      const pressed = await btn2.getAttribute('aria-pressed');
      const active = await page.locator('[data-hero-slide="2"]').getAttribute('data-active');
      check(pressed === 'true' && active === 'true', 'Hero carousel slide 2 activates', `aria-pressed=${pressed} data-active=${active}`);
    }
    const chip = page.locator('section[aria-label="Find your next opportunity"] a', { hasText: 'Scholarships' }).first();
    await Promise.all([
      page.waitForURL(/\/opportunities\?kind=scholarship/, { timeout: 30000 }),
      chip.click(),
    ]);
    await page.waitForFunction(() => document.querySelector('[aria-live="polite"]')?.textContent?.includes('7 opportunities'), null, { timeout: 30000 }).catch(() => {});
    const activeKind = (await page.locator('[aria-label="Opportunity type"] button[aria-pressed="true"]').innerText()).trim();
    const chipCountText = (await page.locator('[aria-live="polite"]').first().innerText()).replace(/\s+/g, ' ').trim();
    check(activeKind === 'Scholarships', 'Hero Scholarships chip activates filter', `${activeKind}; ${chipCountText}`);
    const chipCount = Number((chipCountText.match(/^(\d+)/) || [])[1]);
    check(chipCount === expectedScholarships, `Hero chip returns ${expectedScholarships} open scholarship listings`, chipCountText);
    await checkOverflow(page, 'filtered opportunities');

    await page.goto(`${BASE}/`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    const searchInput = page.locator('form[aria-label="Search opportunities from homepage"] input[name="q"]');
    await searchInput.fill('MTN');
    await Promise.all([
      page.waitForURL(/\/opportunities\?q=MTN/, { timeout: 30000 }),
      page.locator('form[aria-label="Search opportunities from homepage"] button[type="submit"]').click(),
    ]);
    await page.waitForFunction(() => document.querySelector('[aria-live="polite"]')?.textContent?.includes('MTN'), null, { timeout: 30000 }).catch(() => {});
    const searchCountText = (await page.locator('[aria-live="polite"]').first().innerText()).replace(/\s+/g, ' ').trim();
    const searchTitles = (await page.locator('a[href^="/opportunities/"] h3').allInnerTexts()).map(s => s.trim());
    check(searchCountText.includes('1 opportunity') && searchTitles.some(t => /MTN Bright Scholarship/i.test(t)), 'Homepage search MTN finds MTN Bright Scholarship', `${searchCountText}; ${searchTitles.join(' | ')}`);

    await page.goto(`${BASE}/opportunities`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.waitForFunction(() => document.querySelector('[aria-live="polite"]')?.textContent?.includes('opportunities'), null, { timeout: 30000 }).catch(() => {});
    const defaultCountText = (await page.locator('[aria-live="polite"]').first().innerText()).replace(/\s+/g, ' ').trim();
    const defaultCards = await page.locator('a[href^="/opportunities/"]').count();
    check(new RegExp(`^${expectedOpen} opportunities`).test(defaultCountText) && defaultCards === expectedOpen, `Default listings show ${expectedOpen} open opportunities`, `${defaultCountText}; cards=${defaultCards}`);
    await checkOverflow(page, 'default opportunities');
    const detailSlugs = ['mtn-bright-scholarship', 'fulbright-foreign-student-program-ghana', 'amazon-software-development-engineer-internship'];
    for (const slug of detailSlugs) {
      const r = await page.goto(`${BASE}/opportunities/${slug}`, { waitUntil: 'domcontentloaded', timeout: 60000 });
      check(r.status() === 200, `Detail page loads: ${slug}`, String(r.status()));
      await checkOverflow(page, `detail ${slug}`);
    }
    await page.close();
  }

  // ============================================================ Fixture A via UI signup + onboarding
  const emailA = `${TAG}.${name}.ama@example.com`;
  const emailB = `${TAG}.${name}.kofi@example.com`;
  const emailC = `${TAG}.${name}.missing@example.com`;
  let tokensA = null;
  let aMeAfterProfile = null;
  let aRecsAfterProfile = null;

  {
    const page = await context.newPage();
    track(page, 'studentA');
    let resp = await page.goto(`${BASE}/register`, { waitUntil: 'domcontentloaded', timeout: 60000 });
    check(resp.status() === 200, 'Register page loads HTTP 200', String(resp.status()));
    await checkOverflow(page, 'register');
    const pw = page.locator('#reg_password');
    const toggle = page.locator('button[aria-label$="password"]').first();
    check((await pw.getAttribute('type')) === 'password', 'Register password starts hidden');
    await pw.fill(PASSWORD);
    check((await toggle.getAttribute('aria-pressed')) === 'false', 'Register visibility toggle starts unpressed');
    await toggle.click();
    check((await pw.getAttribute('type')) === 'text' && (await toggle.getAttribute('aria-pressed')) === 'true' && (await pw.inputValue()) === PASSWORD, 'Register Show password reveals value without changing it');
    check((await toggle.getAttribute('aria-label')) === 'Hide password', 'Register toggle label changes to Hide password');
    await toggle.click();
    check((await pw.getAttribute('type')) === 'password' && (await pw.inputValue()) === PASSWORD, 'Register Hide password restores hidden value');
    const toggleBox = await toggle.boundingBox();
    check(toggleBox && toggleBox.width >= 44 && toggleBox.height >= 44, 'Register visibility control has >=44px target', toggleBox ? `${Math.round(toggleBox.width)}x${Math.round(toggleBox.height)}` : 'none');

    await page.locator('#first_name').fill('Ama');
    await page.locator('#last_name').fill('Mensah');
    await page.locator('#reg_email').fill(emailA);
    await page.locator('#university').fill('University of Ghana');
    await page.locator('#level').selectOption('400');
    await pw.fill(PASSWORD);
    await page.getByRole('button', { name: 'Create free account' }).click();
    await page.waitForURL(/\/onboarding\?next=%2Fdashboard/, { timeout: 30000 });
    await page.locator('#completion').waitFor({ timeout: 30000 });
    check(page.url().includes('/onboarding?next=%2Fdashboard'), 'Password signup routes to onboarding with dashboard return', page.url());
    const stored = await page.evaluate(() => ({ access: localStorage.getItem('sp_access'), refresh: localStorage.getItem('sp_refresh') }));
    check(!!stored.access && !!stored.refresh, 'Password signup stores access and refresh tokens');
    tokensA = stored;
    await checkOverflow(page, 'onboarding initial');

    await page.getByRole('heading', { name: 'Set up your student profile' }).waitFor();
    await page.locator('#completion').waitFor({ timeout: 30000 });
    const completion0 = String(await progressValue(page, '#completion'));
    const missing0Text = await page.locator('summary').first().innerText();
    check(completion0 === '18', 'Onboarding starts at 18% completion', completion0);
    check(/Missing from your saved profile \(9\)/.test(missing0Text), 'Onboarding lists 9 missing fields initially', missing0Text);

    // Skip discards unsaved edits
    await page.locator('#programme').fill('BSc Computer Science');
    const discardHint = await page.getByText('Skipping discards unsaved edits.').isVisible();
    check(discardHint, 'Skip hint appears when onboarding form is dirty');
    await page.getByRole('button', { name: 'Skip for now', exact: true }).click();
    await page.waitForURL(u => u.pathname === '/dashboard', { timeout: 30000 });
    await page.getByRole('link', { name: 'Resume profile setup', exact: true }).waitFor({ timeout: 30000 });
    check(page.url().endsWith('/dashboard'), 'Skip for now redirects to dashboard', page.url());
    let meAfterSkip = await getMe(tokensA.access);
    check(meAfterSkip.body?.profile?.onboarding_status === 'skipped' && meAfterSkip.body?.profile?.programme === '', 'Skip saves skipped status and discards unsaved edits', `status=${meAfterSkip.body?.profile?.onboarding_status} programme=${JSON.stringify(meAfterSkip.body?.profile?.programme)}`);
    const dashSkipText = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
    check(/18% complete/.test(dashSkipText), 'Dashboard after skip shows 18% complete');
    check(await page.getByRole('link', { name: 'Resume profile setup', exact: true }).isVisible(), 'Dashboard shows Resume profile setup after skip');
    await checkOverflow(page, 'dashboard skipped profile');

    // Resume, validate, save progress, persist after reload
    await page.getByRole('link', { name: 'Resume profile setup', exact: true }).click();
    await page.waitForURL(/\/onboarding(\?|$)/, { timeout: 30000 });
    await page.locator('#programme').waitFor({ timeout: 30000 });
    check((await page.locator('#programme').inputValue()) === '', 'Onboarding resume does not keep discarded programme');
    await page.locator('#grading_scale').fill('4');
    await page.locator('#gpa').fill('4.5');
    await page.getByRole('button', { name: 'Save and finish', exact: true }).click();
    const gpaError = await page.locator('#gpa-error').innerText();
    check(/Enter a GPA from 0 to the scale maximum/.test(gpaError), 'Invalid GPA above scale shows inline error', gpaError);
    check((await page.locator('#gpa').getAttribute('aria-invalid')) === 'true', 'Invalid GPA marks field aria-invalid');
    check(page.url().includes('/onboarding'), 'Invalid profile does not leave onboarding', page.url());
    meAfterSkip = await getMe(tokensA.access);
    check(meAfterSkip.body?.profile?.gpa === null && meAfterSkip.body?.profile?.onboarding_status === 'skipped', 'Invalid profile does not persist or change onboarding status', `gpa=${meAfterSkip.body?.profile?.gpa} status=${meAfterSkip.body?.profile?.onboarding_status}`);

    const profileA = {
      university: 'University of Ghana',
      programme: 'BSc Computer Science',
      level: '400',
      qualifications: 'WASSCE, BSc Computer Science',
      gpa: '3.60',
      grading_scale: '4',
      nationality: 'Ghanaian',
      country_of_residence: 'Ghana',
      interests: 'Software Engineering',
      preferred_destinations: 'United States',
      funding_preferences: 'Fully funded',
    };
    await page.locator('#programme').fill(profileA.programme);
    await page.locator('#qualifications').fill(profileA.qualifications);
    await page.locator('#gpa').fill(profileA.gpa);
    await page.locator('#grading_scale').fill(profileA.grading_scale);
    await page.locator('#nationality').fill(profileA.nationality);
    await page.locator('#country_of_residence').fill(profileA.country_of_residence);
    await page.locator('#interests').fill(profileA.interests);
    await page.locator('#preferred_destinations').fill(profileA.preferred_destinations);
    await page.locator('#funding_preferences').fill(profileA.funding_preferences);
    await page.getByRole('button', { name: 'Save progress', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Changes saved.' }).waitFor({ timeout: 30000 });
    check((await progressValue(page, '#completion')) === 100, 'Save progress updates completion to 100%');
    let meProgress = await getMe(tokensA.access);
    check(meProgress.body?.profile?.onboarding_status === 'in_progress' && meProgress.body?.profile?.gpa === 3.6 && meProgress.body?.profile?.interests?.[0] === 'Software Engineering', 'Save progress persists fields and in_progress status', JSON.stringify({ status: meProgress.body?.profile?.onboarding_status, gpa: meProgress.body?.profile?.gpa, interests: meProgress.body?.profile?.interests }));

    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#programme').waitFor();
    check((await page.locator('#programme').inputValue()) === profileA.programme && (await page.locator('#gpa').inputValue()) === '3.6' && (await page.locator('#preferred_destinations').inputValue()) === 'United States', 'Saved profile fields persist after reload', `programme=${await page.locator('#programme').inputValue()} gpa=${await page.locator('#gpa').inputValue()} dest=${await page.locator('#preferred_destinations').inputValue()}`);
    check((await progressValue(page, '#completion')) === 100, 'Completion remains 100% after reload');
    await page.getByRole('button', { name: 'Save and finish', exact: true }).click();
    await page.waitForURL(u => u.pathname === '/dashboard', { timeout: 30000 });
    await page.getByRole('heading', { name: /Welcome back, Ama/ }).waitFor({ timeout: 30000 });
    check(page.url().endsWith('/dashboard'), 'Save and finish redirects to dashboard', page.url());
    let meDone = await getMe(tokensA.access);
    check(meDone.body?.profile?.onboarding_status === 'completed' && meDone.body?.profile?.completion_percentage === 100, 'Save and finish persists completed status and 100% completion', `status=${meDone.body?.profile?.onboarding_status} completion=${meDone.body?.profile?.completion_percentage}`);
    await page.goto(`${BASE}/onboarding?next=/dashboard`, { waitUntil: 'domcontentloaded' });
    await page.waitForURL(u => u.pathname === '/dashboard', { timeout: 30000 });
    await page.getByRole('heading', { name: /Welcome back, Ama/ }).waitFor({ timeout: 30000 });
    await page.waitForFunction(() => (document.querySelector('section[aria-labelledby="matches-title"]')?.textContent || '').includes('Software Engineering'), null, { timeout: 30000 }).catch(() => {});
    check(page.url().endsWith('/dashboard'), 'Completed onboarding redirects away from onboarding');

    // Dashboard A + recommendations
    const dashA = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
    check(/Welcome back, Ama/.test(dashA), 'Dashboard greets student A by first name');
    check(/100% complete/.test(dashA), 'Dashboard shows 100% profile completion for A');
    const recsA = await getRecs(tokensA.access);
    aMeAfterProfile = (await getMe(tokensA.access)).body;
    aRecsAfterProfile = recsA.body;
    const uiRecsA = await page.evaluate(() => Array.from(document.querySelectorAll('section[aria-labelledby="matches-title"] > div.grid > div')).map(el => ({
      slug: (el.querySelector('a[href^="/opportunities/"]')?.getAttribute('href') || '').replace('/opportunities/', ''),
      title: el.querySelector('h3')?.innerText || '',
      reasons: Array.from(el.querySelectorAll('ul li')).map(li => li.innerText),
    })));
    const flatReasonsA = uiRecsA.flatMap(r => r.reasons);
    check(recsA.status === 200 && recsA.body.count > 0 && recsA.body.results.length === Math.min(6, recsA.body.count) && uiRecsA.length === recsA.body.results.length, 'Dashboard A renders API match count/list', `api count=${recsA.body?.count} api displayed=${recsA.body?.results.length} ui=${uiRecsA.length}`);
    check(uiRecsA.some(r => r.slug === 'fulbright-foreign-student-program-ghana') && flatReasonsA.includes('Matches your level: Level 400') && flatReasonsA.includes('Matches your destination preference: United States') && flatReasonsA.includes('Matches your funding preference: Fully funded (Fully funded)'), 'A match reasons include level, destination and funding', flatReasonsA.join(' | '));
    check(uiRecsA.some(r => r.slug === 'amazon-software-development-engineer-internship') && flatReasonsA.includes('Matches your interest: Software Engineering'), 'A match reasons include interest for Amazon', flatReasonsA.join(' | '));
    check(dashA.includes(emailA) && !dashA.includes(emailB), 'A dashboard shows only A account identity');
    await checkOverflow(page, 'dashboard A complete');
    if (name === 'mobile') {
      await page.setViewportSize({ width: 375, height: 844 });
      await page.waitForTimeout(250);
      await checkOverflow(page, 'dashboard A complete 375px');
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(250);
    }

    // ======================================================== A logout browser + refresh revocation
    const preLogoutRefresh = tokensA.refresh;
    await signOutUi(page);
    const afterLogout = await page.evaluate(() => ({ access: localStorage.getItem('sp_access'), refresh: localStorage.getItem('sp_refresh') }));
    check(afterLogout.access === null && afterLogout.refresh === null, 'Navbar sign out clears local tokens');
    await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
    await page.getByText('Log in to see your dashboard').waitFor({ timeout: 15000 }).catch(() => {});
    check(await page.getByText('Log in to see your dashboard').isVisible(), 'Dashboard is gated after sign out');
    const refreshAfterBrowserLogout = await api('/auth/refresh/', { method: 'POST', body: JSON.stringify({ refresh: preLogoutRefresh }) });
    if (refreshAfterBrowserLogout.status === 200) {
      const existing = out.findings.find(f => f.id === 'logout-refresh-not-revoked');
      if (existing) existing.viewports.push(name);
      else out.findings.push({
        id: 'logout-refresh-not-revoked',
        viewports: [name],
        severity: 'medium',
        summary: 'Browser Sign out clears localStorage but does not call POST /api/auth/logout/, so the pre-logout refresh token still exchanges for a new access token.',
        observed: `POST /api/auth/refresh/ with pre-logout refresh -> HTTP ${refreshAfterBrowserLogout.status}`,
        expected: 'Sign out revokes refresh token (POST /api/auth/logout/) and refresh returns 401.',
        linked: 'Open SCRUM-9 PR #43 adds logout() and calls the backend logout endpoint; not merged on main 7d64d92.',
      });
      console.log(`[${name}] FINDING browser logout did not revoke refresh token (refresh HTTP ${refreshAfterBrowserLogout.status})`);
    } else {
      check(refreshAfterBrowserLogout.status === 401, 'Browser sign out revokes refresh token on server', String(refreshAfterBrowserLogout.status));
    }
    const cleanupLogout = await api('/auth/logout/', { method: 'POST', body: JSON.stringify({ refresh: preLogoutRefresh }) });
    const refreshAfterApiLogout = await api('/auth/refresh/', { method: 'POST', body: JSON.stringify({ refresh: preLogoutRefresh }) });
    check(cleanupLogout.status === 200 && refreshAfterApiLogout.status === 401, 'Backend logout endpoint revokes refresh token', `logout=${cleanupLogout.status} refresh=${refreshAfterApiLogout.status}`);

    // ======================================================== A login + wrong password + expiry simulation
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.locator('#password').waitFor({ timeout: 15000 });
    await checkOverflow(page, 'login');
    const loginPw = page.locator('#password');
    const loginToggle = page.locator('button[aria-label$="password"]').first();
    check((await loginPw.getAttribute('type')) === 'password', 'Login password starts hidden');
    await loginPw.fill(PASSWORD);
    await loginToggle.click();
    check((await loginPw.getAttribute('type')) === 'text' && (await loginPw.inputValue()) === PASSWORD && (await loginToggle.getAttribute('aria-label')) === 'Hide password', 'Login Show password reveals value without changing it');
    await loginToggle.click();
    check((await loginPw.getAttribute('type')) === 'password', 'Login Hide password restores hidden input');
    const loginToggleBox = await loginToggle.boundingBox();
    check(loginToggleBox && loginToggleBox.width >= 44 && loginToggleBox.height >= 44, 'Login visibility control has >=44px target', loginToggleBox ? `${Math.round(loginToggleBox.width)}x${Math.round(loginToggleBox.height)}` : 'none');

    await page.locator('#email').fill(emailA);
    await page.locator('#password').fill('WrongPassword123!');
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await page.getByText('Wrong email or password.').waitFor({ timeout: 15000 });
    const afterWrongLogin = await page.evaluate(() => ({ access: localStorage.getItem('sp_access'), refresh: localStorage.getItem('sp_refresh') }));
    check(afterWrongLogin.access === null && afterWrongLogin.refresh === null, 'Wrong password shows error and stores no session tokens');
    await page.locator('#password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await page.waitForURL(u => u.pathname === '/dashboard', { timeout: 30000 });
    await page.getByRole('heading', { name: /Welcome back, Ama/ }).waitFor({ timeout: 30000 });
    check(page.url().endsWith('/dashboard'), 'Valid password login returns to dashboard');
    const validLoginTokens = await page.evaluate(() => ({ access: localStorage.getItem('sp_access'), refresh: localStorage.getItem('sp_refresh') }));
    check(!!validLoginTokens.access && !!validLoginTokens.refresh, 'Valid password login stores tokens');

    // simulate expired access token in browser
    await page.evaluate(() => localStorage.setItem('sp_access', 'expired-or-invalid-access-token'));
    await page.reload({ waitUntil: 'domcontentloaded' });
    let expiryPrompt = true;
    await page.getByText('Log in to see your dashboard').waitFor({ timeout: 15000 }).catch(() => { expiryPrompt = false; });
    if (!expiryPrompt) {
      check(false, 'Expired access token prompts login on main');
    } else {
      const manualRefresh = await api('/auth/refresh/', { method: 'POST', body: JSON.stringify({ refresh: validLoginTokens.refresh }) });
      const refreshedAccess = manualRefresh.body?.access;
      const refreshedMe = refreshedAccess ? await getMe(refreshedAccess) : { status: 0 };
      const existing = out.findings.find(f => f.id === 'expired-access-no-auto-refresh');
      if (existing) existing.viewports.push(name);
      else out.findings.push({
        id: 'expired-access-no-auto-refresh',
        viewports: [name],
        severity: 'advisory',
        summary: 'With an invalid/expired access token and a valid stored refresh token, dashboard shows the login prompt instead of refreshing the session.',
        observed: `Dashboard showed login prompt; manual POST /api/auth/refresh/ -> HTTP ${manualRefresh.status} and /auth/me/ -> HTTP ${refreshedMe.status}.`,
        expected: 'SCRUM-9 session lifecycle (open PR #43) adds automatic one-time refresh and retry; on main 7d64d92 the student is prompted to log in again.',
        linked: 'Open SCRUM-9 PR #43; backend expiry and refresh already work.',
      });
      console.log(`[${name}] FINDING invalid access token shows login prompt; manual refresh HTTP ${manualRefresh.status}`);
    }
    await page.evaluate(() => { localStorage.clear(); });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.close();
  }

  // ============================================================ Fixture C (missing data) via API + UI clear
  {
    const c = await apiRegisterAndLogin(emailC, 'Missing', 'Data', 'University of Cape Coast', '100');
    const cRefresh = c.refresh;
    const page = await context.newPage();
    track(page, 'studentC');
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.locator('#email').fill(emailC);
    await page.locator('#password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await page.waitForURL(u => u.pathname === '/dashboard', { timeout: 30000 });
    await page.goto(`${BASE}/dashboard/profile`, { waitUntil: 'domcontentloaded' });
    await page.locator('#university').waitFor();
    await checkOverflow(page, 'profile editor C');
    const blank = {
      university: '', programme: '', qualifications: '', gpa: '', grading_scale: '',
      nationality: '', country_of_residence: '', interests: '', preferred_destinations: '', funding_preferences: '',
    };
    for (const [k, v] of Object.entries(blank)) {
      await page.locator(`#${k}`).fill(v);
    }
    await page.locator('#level').selectOption('');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Changes saved.' }).waitFor({ timeout: 30000 });
    check((await progressValue(page, '#completion')) === 0, 'Clearing all profile fields yields 0% completion');
    const cMe = await getMe(c.access);
    check(cMe.body?.profile?.completion_percentage === 0 && (cMe.body?.profile?.missing_fields?.length ?? 0) === 11, 'Missing-data profile returns 0% and 11 missing fields from API', `completion=${cMe.body?.profile?.completion_percentage} missing=${cMe.body?.profile?.missing_fields?.length}`);
    const cRecs = await getRecs(c.access);
    check(cRecs.status === 200 && cRecs.body.count === 0 && cRecs.body.results.length === 0, 'Missing-data profile receives empty recommendations', `status=${cRecs.status} count=${cRecs.body?.count}`);
    await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: /Welcome back, Missing/ }).waitFor({ timeout: 30000 });
    await page.waitForFunction(() => /0% complete/.test(document.querySelector('main')?.textContent || ''), null, { timeout: 30000 }).catch(() => {});
    const dashC = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
    check(/0% complete/.test(dashC), 'Dashboard missing-data profile shows 0% complete');
    check(/No matches yet\. Update your profile preferences or browse all opportunities\./.test(dashC), 'Dashboard shows no-matches empty state for missing data');
    check(/Add academic level/i.test(dashC) && /Add programme of study/i.test(dashC), 'Dashboard lists missing-field links for missing data');
    await checkOverflow(page, 'dashboard C missing data');
    await signOutUi(page).catch(() => {});
    await page.evaluate(() => localStorage.clear());
    await api('/auth/logout/', { method: 'POST', body: JSON.stringify({ refresh: cRefresh }) });
    await page.close();
  }

  // ============================================================ Student B via API fixture + UI login/profile/update
  {
    const b = await apiRegisterAndLogin(emailB, 'Kofi', 'Boateng', 'KNUST', '200');
    const fullB = await patchMe(b.access, {
      university: 'KNUST', programme: 'BSc Nursing', level: '200',
      qualifications: 'WASSCE, BSc Nursing', gpa: '3.20', grading_scale: '4',
      nationality: 'Ghanaian', country_of_residence: 'Ghana',
      interests: ['Nursing'], preferred_destinations: ['Canada'], funding_preferences: ['Free'],
      onboarding_status: 'completed',
    });
    check(fullB.profile.completion_percentage === 100 && fullB.profile.onboarding_status === 'completed', 'Fixture B created complete via API', `completion=${fullB.profile.completion_percentage} status=${fullB.profile.onboarding_status}`);
    const page = await context.newPage();
    track(page, 'studentB');
    await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
    await page.locator('#email').fill(emailB);
    await page.locator('#password').fill(PASSWORD);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await page.waitForURL(u => u.pathname === '/dashboard', { timeout: 30000 });
    await page.getByRole('heading', { name: /Welcome back, Kofi/ }).waitFor({ timeout: 30000 });
    await page.waitForFunction(() => /Matches your level/.test(document.querySelector('section[aria-labelledby="matches-title"]')?.textContent || ''), null, { timeout: 30000 }).catch(() => {});
    const tokensB = await page.evaluate(() => ({ access: localStorage.getItem('sp_access'), refresh: localStorage.getItem('sp_refresh') }));
    const meB = (await getMe(tokensB.access)).body;
    const recsBInitial = (await getRecs(tokensB.access)).body;
    const recsBWrongUser = (await getRecs(tokensB.access, `?user_id=${aMeAfterProfile.id}`)).body;
    const meBWrongUser = (await getMe(tokensB.access, `?user_id=${aMeAfterProfile.id}`)).body;
    check(meB.id === b.user.id && meB.email === emailB && meB.id !== aMeAfterProfile.id, 'Student B /auth/me returns only B account', `${meB.email} id=${meB.id}`);
    check(meBWrongUser.email === emailB && !JSON.stringify(meBWrongUser).includes(emailA), 'B cannot read A via /auth/me user_id query');
    check(JSON.stringify(recsBWrongUser) === JSON.stringify(recsBInitial), 'B recommendations user_id query cannot impersonate A');
    check(recsBInitial.count === expected200 && recsBInitial.results.every(r => r.reasons.length === 1 && r.reasons[0] === 'Matches your level: Level 200'), `B initial recommendations rank ${expected200} level-200 matches with level-only reasons`, `count=${recsBInitial.count} reasons=${recsBInitial.results.map(r => r.reasons.join(';')).join(' | ')}`);
    check(JSON.stringify(recsBInitial) !== JSON.stringify(aRecsAfterProfile), 'Two students receive different recommendations');
    const dashBInitialText = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
    check(dashBInitialText.includes(emailB) && dashBInitialText.includes('Welcome back, Kofi') && !dashBInitialText.includes(emailA) && !dashBInitialText.includes('Ama Mensah'), 'B dashboard shows B identity and does not expose A');
    await checkOverflow(page, 'dashboard B initial');

    // Update B preferences via UI profile editor
    await page.goto(`${BASE}/dashboard/profile`, { waitUntil: 'domcontentloaded' });
    await page.locator('#programme').waitFor();
    await page.locator('#level').selectOption('400');
    await page.locator('#interests').fill('Software Engineering');
    await page.locator('#preferred_destinations').fill('United States');
    await page.locator('#funding_preferences').fill('Paid');
    await page.getByRole('button', { name: 'Save changes', exact: true }).click();
    await page.getByRole('status').filter({ hasText: 'Changes saved.' }).waitFor({ timeout: 30000 });
    check((await page.locator('#level').inputValue()) === '400' && (await progressValue(page, '#completion')) === 100, 'B profile changes save via UI and keep 100% completion');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.locator('#level').waitFor();
    check((await page.locator('#level').inputValue()) === '400' && (await page.locator('#interests').inputValue()) === 'Software Engineering' && (await page.locator('#preferred_destinations').inputValue()) === 'United States' && (await page.locator('#funding_preferences').inputValue()) === 'Paid', 'B updated preferences persist after reload');
    await page.goto(`${BASE}/dashboard`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: /Welcome back, Kofi/ }).waitFor({ timeout: 30000 });
    await page.waitForFunction(() => (document.querySelector('section[aria-labelledby="matches-title"]')?.textContent || '').includes('Paid'), null, { timeout: 30000 }).catch(() => {});
    const recsBUpdated = (await getRecs(tokensB.access)).body;
    const recsBUpdatedWrongUser = (await getRecs(tokensB.access, `?user_id=${aMeAfterProfile.id}`)).body;
    check(recsBUpdated.count > recsBInitial.count && recsBUpdated.results.length === Math.min(6, recsBUpdated.count), 'B updated recommendations expand match count and show the first page', `initial count=${recsBInitial.count} updated count=${recsBUpdated.count} displayed=${recsBUpdated.results.length}`);
    const topB = recsBUpdated.results[0];
    check(topB?.opportunity?.slug === 'amazon-software-development-engineer-internship' && topB.score === 7 && topB.reasons.includes('Matches your interest: Software Engineering') && topB.reasons.includes('Matches your funding preference: Paid (Paid opportunity)') && topB.reasons.includes('Matches your level: Level 400'), 'B changed preferences update top match and reasons', JSON.stringify({ slug: topB?.opportunity?.slug, score: topB?.score, reasons: topB?.reasons }));
    const fulbrightB = recsBUpdated.results.find(r => r.opportunity.slug === 'fulbright-foreign-student-program-ghana');
    check(!!fulbrightB && fulbrightB.reasons.includes('Matches your destination preference: United States') && fulbrightB.reasons.includes('Matches your level: Level 400'), 'B destination preference appears in match reasons', JSON.stringify(fulbrightB?.reasons));
    const uiRecsB = await page.evaluate(() => Array.from(document.querySelectorAll('section[aria-labelledby="matches-title"] > div.grid > div')).map(el => ({
      slug: (el.querySelector('a[href^="/opportunities/"]')?.getAttribute('href') || '').replace('/opportunities/', ''),
      reasons: Array.from(el.querySelectorAll('ul li')).map(li => li.innerText),
    })));
    const uiReasonsB = uiRecsB.flatMap(x => x.reasons);
    check(uiRecsB.length === recsBUpdated.results.length && uiReasonsB.includes('Matches your interest: Software Engineering') && uiReasonsB.includes('Matches your destination preference: United States') && uiReasonsB.includes('Matches your funding preference: Paid (Paid opportunity)'), 'B dashboard displays updated match reasons', uiReasonsB.join(' | '));
    check(JSON.stringify(recsBUpdatedWrongUser) === JSON.stringify(recsBUpdated), 'B user_id query still cannot change recommendations after preference update');
    const aMeNow = await getMe(tokensA.access);
    const aRecsNow = await getRecs(tokensA.access);
    check(JSON.stringify(aMeNow.body) === JSON.stringify(aMeAfterProfile), 'A account data unchanged after B preference update');
    check(JSON.stringify(aRecsNow.body) === JSON.stringify(aRecsAfterProfile), 'A recommendations unchanged after B preference update');
    const aLogin = await api('/auth/login/', { method: 'POST', body: JSON.stringify({ username: emailA, password: PASSWORD }) });
    const aMeLogin = await getMe(aLogin.body.access);
    check(aLogin.status === 200 && aMeLogin.body.email === emailA && aMeLogin.body.profile.level === '400' && aMeLogin.body.profile.interests[0] === 'Software Engineering', 'A password login still returns A own updated profile');
    check(!JSON.stringify(recsBUpdated).includes(emailA) && !JSON.stringify(aRecsNow.body).includes(emailB), 'Recommendation payloads contain no other student identity');
    await checkOverflow(page, 'dashboard B updated');

    // B logout UI again to verify desktop/mobile sign-out on main
    const bRefreshBefore = tokensB.refresh;
    await signOutUi(page);
    const bAfterLogout = await page.evaluate(() => ({ access: localStorage.getItem('sp_access'), refresh: localStorage.getItem('sp_refresh') }));
    check(bAfterLogout.access === null && bAfterLogout.refresh === null, 'B sign out clears local tokens');
    const bRefreshCheck = await api('/auth/refresh/', { method: 'POST', body: JSON.stringify({ refresh: bRefreshBefore }) });
    check(bRefreshCheck.status === 200, 'Observed browser sign-out leaves B refresh token usable on main (known PR #43 gap)', `HTTP ${bRefreshCheck.status}`);
    await api('/auth/logout/', { method: 'POST', body: JSON.stringify({ refresh: bRefreshBefore }) });
    await page.close();
  }

  // ============================================================ final per-viewport checks
  check(vp.pageErrors.length === 0, 'No uncaught page errors', vp.pageErrors.join(' ; '));
  const unexpectedBad = vp.badResponses.filter(x => !/\(studentC\): 401|Wrong email|studentA: 401 \S*\/auth\/login|studentB: 401 \S*\/auth\/login/.test(x));
  // Expected wrong-password 401 and invalid-access 401 are collected; record them separately.
  vp.expectedFailures = vp.badResponses.filter(x => /401/.test(x));
  const trulyBad = vp.badResponses.filter(x => !/401/.test(x));
  check(trulyBad.length === 0, 'No unexpected HTTP error responses', trulyBad.join(' ; '));
  const expectedConsole = vp.consoleErrors.filter(x => /Failed to load resource: the server responded with a status of 401/.test(x));
  const unexpectedConsole = vp.consoleErrors.filter(x => !expectedConsole.includes(x));
  vp.expectedConsoleErrors = expectedConsole;
  check(unexpectedConsole.length === 0, 'No unexpected console errors', unexpectedConsole.join(' ; '));
  check(expectedConsole.length <= 3, 'Only expected 401 console errors occurred (wrong password / expired token)', String(expectedConsole.length));

  await browser.close();
}

try {
  const desktop = await runViewport('desktop', { viewport: { width: 1440, height: 900 } });
  save();
  const mobileOptions = {
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  };
  await runViewport('mobile', mobileOptions);
  save();
  out.finishedAt = new Date().toISOString();
  out.summary = {
    desktopChecks: out.viewports.desktop.checks.filter(c => c.pass).length,
    desktopTotal: out.viewports.desktop.checks.length,
    mobileChecks: out.viewports.mobile.checks.filter(c => c.pass).length,
    mobileTotal: out.viewports.mobile.checks.length,
    issues: out.issues.length,
    findings: out.findings.length,
  };
  save();
  console.log('SUMMARY', JSON.stringify(out.summary));
  if (out.issues.length) {
    console.log('ISSUES', JSON.stringify(out.issues, null, 2));
    process.exitCode = 1;
  }
} catch (e) {
  out.fatal = String(e?.stack || e);
  save();
  console.error('FATAL', out.fatal);
  process.exit(2);
}

