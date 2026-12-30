# SCRUM-15 — onboarding, authentication, profiles and matching E2E QA

Tested on 30 December 2026 against `main` at `7d64d92`, from branch
`test/scrum-15-e2e`.

## Build, environment and fixtures

- **Backend:** fresh temporary copy with a fresh SQLite database, migrations and
  `python manage.py seed` (20 listings; 18 active; 11 open on the test date).
  `manage.py check` was clean and `python manage.py test api -v 2` passed all
  **84** backend tests, including Google token/account tests, profile validation,
  session/logout expiry tests and recommendation rule/isolation tests.
- **Frontend:** production build passed on `7d64d92` with
  `NEXT_PUBLIC_API_URL=http://127.0.0.1:8000/api` and
  `API_INTERNAL_URL=http://127.0.0.1:8000/api`. All **33** frontend regression
  tests passed (`node --experimental-strip-types --test tests/*.test.mjs`).
- **Browser:** Playwright-core with local Chrome at **1440 × 900** (desktop) and
  **390 × 844** mobile emulation (touch, mobile user agent, DPR 2). A 375 × 844
  overflow recheck was added for the dashboard.
- **Isolated fixtures:** unique accounts per viewport were created through the UI
  and API against the temporary backend: Student A (completed profile, Level 400,
  Software Engineering, United States, Fully funded), Student B (initially Level
  200, Nursing, Canada, Free, then updated through the UI), and Student C (all
  profile fields cleared to test missing data). Seed deadlines are fixed dates, so
  the counts below (11 open listings, 7 open scholarships) are for 30 December
  2026; the automation script derives open counts from the API where practical.

## Results summary

| Area | Desktop | Mobile |
| --- | --- | --- |
| Discovery recheck (home, search, filters, listings, details) | Pass | Pass |
| Password signup, login and show/hide controls | Pass | Pass |
| Logout and expired-session handling | Gaps DEF-02/03 | Gaps DEF-02/03 |
| Onboarding skip, resume, validation, persistence, completion | Pass | Pass |
| Missing-data profile and empty recommendations | Pass | Functional pass; layout DEF-01 |
| Two-student comparison and preference updates | Pass | Functional pass; layout DEF-01 |
| Horizontal overflow check | Pass (100/100 checks) | **95/101** (6 dashboard failures, DEF-01) |

The repeatable script finished desktop **100/100** passing checks and mobile
**95/101** passing checks, with **6 issues** (all DEF-01) and **2 findings**
(DEF-02/03). It exits 1 on current `main` because DEF-01 is still open.

## Scenario steps, expected and actual

### Discovery recheck after Sprint 1 merges

- Steps: open home; check H1 and hero carousel; activate Scholarships chip;
  search `MTN`; open `/opportunities`; open MTN, Fulbright Ghana and Amazon
  internship detail pages.
- Expected: home renders; four hero slides and controls work; Scholarships chip
  shows 7 open scholarships; search shows 1 MTN result; default listings show 11
  open cards; details return HTTP 200; no horizontal overflow.
- Actual: all passed on desktop and mobile (390/390 widths for public pages).
  Hero slide 2 activates (`aria-pressed=true`, `data-active=true`); chip count is
  `7 opportunities`; search count is `1 opportunity for “MTN”`; listings are
  `11 opportunities` with 11 cards; all three detail pages returned 200.

### Password signup, login and visibility controls

- Steps: on `/register`, toggle Show/Hide; fill Ama Mensah, University of Ghana,
  Level 400 and submit; log out; on `/login` toggle Show/Hide, try a wrong
  password, then the correct password.
- Expected: passwords start hidden; Show reveals the same value and changes the
  label to Hide password; Hide restores type `password`; target is at least
  44 × 44 px; signup redirects to `/onboarding?next=%2Fdashboard` and stores both
  tokens; wrong password shows an error and stores no tokens; valid login returns
  to `/dashboard`.
- Actual: all passed on desktop and mobile. Toggle measured **67 × 47 px** on both
  forms; `aria-pressed` and `aria-label` updated correctly; wrong-password UI
  showed `Wrong email or password.` with no stored tokens; valid login stored
  `sp_access` and `sp_refresh` and reached the dashboard.

### Google signup/login

- Steps: check `main` frontend and local Google endpoint; review backend tests.
- Expected: test Google signup/login end to end where available.
- Actual: the Google button/flow is **not on `main`**; it is in open PR #43
  (`feat(auth): Google sign-in and session lifecycle (SCRUM-9)`). Locally,
  `POST /api/auth/google/` returns `503 {"detail":"Google sign-in is not
  configured."}` without `GOOGLE_CLIENT_ID`. Existing backend tests cover verified
  token signup/login and email-conflict handling (part of the 84 passing tests).
  Live Google OAuth browser verification is blocked until PR #43 is merged and a
  real client is configured.

### Logout and session expiry

- Steps: after a completed session, use the Navbar/mobile menu **Sign out**;
  inspect local storage and try the pre-logout refresh token with
  `POST /api/auth/refresh/`; also call `POST /api/auth/logout/` with that token and
  retry refresh. Reload `/dashboard`; separately replace `sp_access` with an
  invalid token while `sp_refresh` remains valid, reload, then call refresh
  manually.
- Expected: Sign out clears local tokens, gates the dashboard and revokes the
  refresh token (refresh returns 401); an expired access token with a valid
  refresh token refreshes once/retries or otherwise clearly re-authenticates.
- Actual: Sign out cleared `sp_access` and `sp_refresh` and `/dashboard` showed
  `Log in to see your dashboard`. However the pre-logout refresh token still
  returned **HTTP 200** from `/api/auth/refresh/` (DEF-02); only the backend
  `/api/auth/logout/` call returned 200 and made refresh return 401 (invalid
  logout token returns 400). With an invalid access token and valid refresh token
  the dashboard showed the login prompt instead of refreshing; a manual refresh
  returned 200 and `/auth/me/` returned 200 (DEF-03). Backend revocation/expiry
  behavior is covered by the passing backend tests; both gaps are addressed by
  open SCRUM-9 PR #43 and need retesting after merge.

### Onboarding skip, resume, validation, persistence and completion

- Steps: sign up; inspect initial progress/missing list; edit programme then click
  Skip for now; use Resume profile setup; enter GPA 4.5 with grading scale 4 and
  click Save and finish; correct the fields and click Save progress; reload; click
  Save and finish; revisit `/onboarding?next=/dashboard`.
- Expected: onboarding starts at 18% with 9 missing fields; dirty skip shows the
  discard hint and saves `skipped` without persisting unsaved edits; resume does
  not keep discarded edits; invalid GPA shows an inline error, marks the field
  invalid and does not persist/navigate; Save progress persists fields and
  `in_progress`; reload keeps values and 100%; Save and finish sets `completed`;
  completed onboarding redirects away.
- Actual: all passed on desktop and mobile. Initial completion was **18%** with
  **9** missing fields; skip set status `skipped` and programme remained empty;
  Resume profile setup opened `/onboarding` (dashboard default) with empty
  programme; GPA error read `Enter a GPA from 0 to the scale maximum with up to
  two decimal places.` and `aria-invalid=true`; Save progress set `in_progress`,
  GPA `3.6`, interest `Software Engineering` and **100%**; values persisted after
  reload; Save and finish set `completed` and redirected to `/dashboard`;
  completed onboarding redirected to `/dashboard`.

### Profile persistence, missing data and completion indicator

- Steps: as Student C, clear every profile field and level in the merged profile
  editor, save, inspect API/DOM, then open `/dashboard`.
- Expected: 0% completion, 11 missing fields from the API, empty recommendations
  with the no-matches state, missing-field links, no horizontal overflow.
- Actual: functional results passed on both viewports: progress **0%**, API
  completion 0 with **11** missing fields, recommendations count 0, dashboard
  `No matches yet. Update your profile preferences or browse all opportunities.`,
  and `Add academic level` / `Add programme of study` links. Mobile layout failed
  the overflow check at 390px (**scrollWidth 410 vs clientWidth 390**, DEF-01).

### Two students, personalisation and isolation

- Steps: Student A login/complete; Student B created via API then logged in via
  UI; compare `/auth/me/`, recommendations, dashboard text and `?user_id=` query
  attempts. Update B through `/dashboard/profile` to Level 400, Software
  Engineering, United States and Paid; reload and reopen dashboard; re-check A.
- Expected: A and B see different recommendations; reasons explain level,
  interest, destination and funding preferences; B's profile updates persist and
  change matches/reasons; `?user_id=` cannot read or impersonate the other
  student; A data/recommendations stay unchanged; no other student's identity
  appears in payloads or UI; mobile layout has no overflow.
- Actual: A rendered **11** matches (**6** displayed) with reasons including
  `Matches your level: Level 400`, `Matches your destination preference: United
  States`, `Matches your funding preference: Fully funded (Fully funded)` and
  Amazon's `Matches your interest: Software Engineering`. B initially had **5**
  Level 200 matches with level-only reasons. B profile edits saved at **100%**
  and persisted after reload; B matches expanded to **11** (**6** displayed) with
  Amazon top score **7** including level, Software Engineering and Paid reasons,
  and Fulbright including destination United States. A's profile and
  recommendations were byte-for-byte unchanged after B's update; `?user_id=`
  queries returned only B's own data; recommendation payloads contained no other
  account identity. Dashboard identity text showed only the signed-in account.
  Mobile dashboard checks failed horizontal overflow in skipped, complete,
  missing-data, initial-B and updated-B states (DEF-01).

## Defects and findings

| ID | Severity | Status | Area | Summary |
| --- | --- | --- | --- | --- |
| DEF-01 | Medium | Open | Dashboard mobile layout | Horizontal overflow at mobile widths on every tested dashboard account state |
| DEF-02 | Medium | Open (gap addressed by open PR #43) | Auth logout | UI Sign out clears local tokens but does not revoke the refresh token server-side |
| DEF-03 | Low / advisory | Open (gap addressed by open PR #43) | Auth expiry | Expired access token shows the login prompt instead of refreshing with the stored refresh token |

### DEF-01 — Mobile dashboard horizontal overflow

- **Location:** `frontend/app/dashboard/page.tsx:248` outer grid
  `mt-10 grid gap-8 lg:grid-cols-[1.45fr_0.85fr]`.
- **Steps to reproduce:** sign in with any fixture on a 390 × 844 mobile
  viewport (or 375 × 844) and open `/dashboard`; the issue appears with skipped,
  complete and missing-data profiles.
- **Expected:** no horizontal scrolling; `documentElement.scrollWidth` equals
  `clientWidth`.
- **Actual:** at 390px, `scrollWidth` is **395** for skipped/complete/initial/updated
  profiles and **410** for the missing-data profile; at 375px, `scrollWidth` is
  **395** vs `clientWidth` **375**. The header card, Saved section, Matches
  section and aside all extend past the right edge (e.g. right edge 395.3px).
  The dashboard grid's implicit auto column is stretched by the min-content width
  of the **Deadline watchlist** card (375.3px), whose long truncated provider text
  contributes intrinsic width inside the grid. Hiding the Deadline watchlist card
  restores `scrollWidth` 390 and column width 350; forcing
  `grid-template-columns: minmax(0, 1fr)` restores 335px at the 375px viewport.
  Other tested pages (home, listings, details, register, login, onboarding,
  profile editor) do not overflow.
- **Suggested fix:** constrain the dashboard grid columns at mobile and large
  widths, e.g. `grid-cols-1` / `minmax(0, 1fr)` and/or `min-w-0` on the grid
  children, so the watchlist truncation stays within the viewport.
- **Flagged on:** PR #42 / SCRUM-11 dashboard integration and SCRUM-15. Retest
  needed after a fix; the repeatable script currently fails 6 mobile checks on
  this defect.

### DEF-02 — Sign out does not revoke refresh token server-side

- **Location:** `frontend/components/Navbar.tsx` `signOut()` (clears localStorage
  only; no `POST /api/auth/logout/`).
- **Steps:** sign in, capture `sp_refresh`, click Sign out, then call
  `POST /api/auth/refresh/` with the captured token.
- **Expected:** HTTP 401 after sign out (refresh token revoked).
- **Actual:** HTTP 200 with a new access token; local storage and UI are signed
  out, and backend `/api/auth/logout/` works when called directly (200, subsequent
  refresh 401).
- **Note:** SCRUM-9 open PR #43 adds session lifecycle/logout handling; retest
  after merge.

### DEF-03 — Expired access token does not refresh automatically

- **Location:** frontend dashboard/auth loading on `main` (stored `sp_refresh`
  is not used by `authFetch`/dashboard to recover a 401).
- **Steps:** sign in, replace `sp_access` with an invalid token while keeping
  `sp_refresh`, reload `/dashboard`.
- **Expected:** one refresh-and-retry using the valid refresh token, preserving
  the signed-in session.
- **Actual:** the dashboard shows the logged-out prompt; a manual
  `POST /api/auth/refresh/` returns 200 and `/auth/me/` then returns 200.
- **Note:** SCRUM-9 open PR #43 adds automatic one-time refresh/retry; retest
  after merge.

## Automated regression checks

The repeatable browser script is committed at
`scripts/qa/scrum-15-e2e.mjs`. It covers discovery, signup/login and visibility
controls, onboarding, profile validation/completion, missing data, two-student
isolation, preference changes/reasons, logout, expiry, and horizontal overflow on
desktop and mobile (including a 375px dashboard recheck). It creates unique
fixture emails per run and does not reset shared data.

Prerequisites: a fresh migrated/seeded backend and a production frontend build
pointed at it (see the file header for environment overrides). `playwright-core`
is not a repository dependency; install it in a temporary working directory or
provide `PLAYWRIGHT_CORE`:

```sh
# From a temp directory containing playwright-core in node_modules
QA_BASE_URL=http://localhost:3000 \
QA_API_URL=http://127.0.0.1:8000/api \
QA_OUT=/tmp/scrum-15-results.json \
node /path/to/scholarpulse/scripts/qa/scrum-15-e2e.mjs
```

On 30 December 2026 this produced desktop **100/100** passing checks, mobile
**95/101** passing checks, 2 session findings (DEF-02/03) and 6 overflow issues
(DEF-01), exiting 1 because DEF-01 remains open. Expected console 401s from the
deliberate wrong-password and invalid-token checks are recorded separately and
not counted as unexpected errors.

## Not verified or blocked

- Google sign-in browser UI cannot be tested on current `main`; the frontend
  Google flow is in open PR #43 and live OAuth requires configured credentials.
  Backend Google token tests pass, but live Google OAuth is unverified.
- PostgreSQL-specific behavior was not verified: local QA used a fresh SQLite
  database (no local PostgreSQL/Docker service was used).
- Mobile checks used Chromium mobile emulation, not real iOS Safari/Android
  WebKit devices.
- Full accessibility/screen-reader, load/performance and every network-failure
  state were not re-run in this pass; existing regression suites cover the
  ordinary error/retry paths.
- Peer review is still required (Reviewer: Bright; Merge owner: Ali). This report
  is QA evidence, not approval or a merge decision.
