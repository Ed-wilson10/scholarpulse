# SCRUM-9 — Google sign-in integration status

Implementation uses the Google Identity Services rendered button on both forms and
the existing backend's verified-ID-token endpoint. The browser never decodes or
trusts token claims. Existing-email conflicts direct students to password login;
unavailable configuration leaves password login usable without loading Google.

## Verified on 29 December 2026

- Production frontend build passes; 37 frontend tests pass.
- All 84 backend tests pass with Django checks clean in the isolated Python runtime.
- Real Playwright: missing configuration shows a disabled Google control and no
  Google script. Password-login validation remains available.
- Real API: an invalid access token is recovered through refresh (HTTP 200), and
  the profile loads. Sign out returns 200, clears both local tokens, and reusing
  the revoked refresh token returns 401.
- Automated tests cover parallel 401 recovery with a shared refresh, invalid
  refresh, transient refresh outage, logout during refresh, Google conflict and
  malformed-session responses, local logout on network failure and safe redirects.
- Profile editing uses a stable session key, not the rotating access token, so
  refreshing access does not invalidate later saves or discard an in-progress form.
  The same adaptation is carried into Bright's shared editor in PR #39.

## Real-provider QA — 30 December 2026 (PR #43 head 5eff7e1)

- **Review fix:** `authFetch` captures the stable login-session key before sending
  and checks it before refresh and again before retry. Two new tests cover account
  switching before a delayed 401 (only the original PATCH is sent) and account
  switching while refresh is pending. 39 frontend tests and the production build
  pass on the PR branch.
- **Google Cloud setup:** External/Testing OAuth client with test user
  `edseyjr@gmail.com`, and authorized JavaScript origins `http://localhost:3000`
  and `http://127.0.0.1:3000`. Only the public client ID is stored in local,
  ignored `.env` files; the client secret was never copied into the repo.
- **Real browser sign-in:** the official Google Identity Services popup opens for
  the Google account and completes the real credential exchange.
  - Existing password account conflict returns HTTP 409 and the UI directs the
    student to password sign-in; the account is not silently linked.
  - Returning linked account (temporary local QA link, removed afterwards) returned
    HTTP 200 with `is_new_user: false`, issued tokens and opened `/dashboard`.
  - Signing in from `/login?next=%2Fopportunities` preserved the return destination.
  - Logout returned 200, cleared local tokens, gated `/dashboard`, and the revoked
    refresh token was rejected with 401.
  - Dismissing the popup left the form usable without a stuck busy state; selecting
    Continue with Google again succeeded. Keyboard Enter activated the control.
  - At 390px width the Google button fits the layout with no horizontal overflow.
    The merged SCRUM-16 password visibility controls still show/hide correctly.
  - New Google account creation returned HTTP 200 with `is_new_user: true` and
    tokens, and routed to `/onboarding?next=%2Fdashboard`.
- **Local integration with #39 (not merged remotely):** `/onboarding` loaded the
  shared profile editor. Replacing the access token with an invalid value and
  saving refreshed through `/auth/refresh/` without losing the draft; saving
  progress returned `onboarding_status: "in_progress"`, Save and finish returned
  `completed`, redirected to `/dashboard`, and revisiting `/onboarding` redirected
  away. The temporary new account and temporary Google link were then removed by
  restoring the pre-QA database backup.
- **Local integration checks:** production build passes with 45 frontend tests
  (SCRUM-9 + #39 onboarding + #41 password controls + SCRUM-11 dashboard).
  All 84 backend tests pass with Django checks clean.
- **Known console noise:** pages loading the Google button still log a 403 for
  `accounts.google.com/gsi/button` plus
  `[GSI_LOGGER]: The given origin is not allowed for the given client ID.` despite
  both origins being saved in Google Cloud. A minimal page using only Google's
  official snippet reproduces the same 403, so it is not caused by this component;
  real popup sign-in still succeeds. A Cross-Origin-Opener-Policy warning also
  appears while the popup is open. This is not claimed as a clean console.

## Blocking follow-up — do not mark Done or merge yet

Main at `7d64d92` now includes onboarding (#39) and
the dashboard (#42). The integration uses the shared `ProfileEditor` for
onboarding and profile editing. Both registration methods receive the same
validated return destination. Recheck the Google popup with the configured
OAuth client on this integrated revision before signing off.

## Integrated revision recheck — 30 December 2026

At `b46eff7`, all 45 frontend tests, all 84 backend tests, Django checks and
the production build pass. A fresh official Google popup completed credential
exchange against the real backend and returned the expected 409 for the existing
password account; password login remained usable. Django was restarted after the
initial attempt found it stopped. This recheck did not link or delete any account.
Earlier new-user/returning-user QA above remains the evidence for those paths;
they were not repeated against this revision using a new Google account.

The branch is ready for peer review, not a claim of approval or a clean Google
console. See `docs/google-signin-local-setup.md` for teammate configuration.

Still untested: real third-party password-manager autofill. Refresh tokens are
revoked at logout; already-issued access tokens remain valid until their existing
expiry. Local storage remains the project's existing token storage policy, not an
XSS-resistant credential store. SCRUM-9 is not moved to Done yet.
