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
  The same adaptation is requested on Bright's extracted editor in PR #39.

## Blocking follow-up — do not mark Done or merge yet

Neither local environment contains a Google OAuth Web client ID. Configure the
same public client ID as `GOOGLE_CLIENT_ID` in backend/.env and
`NEXT_PUBLIC_GOOGLE_CLIENT_ID` in frontend/.env.local. In Google Cloud authorise the
exact browser origin, e.g. `http://localhost:3000`. No client secret is needed by
this flow. Restart both processes after configuration.

Bright's draft PR #39 supplies `/onboarding`; new Google users are routed there,
but that route is deliberately not duplicated in this PR.

Still needed: real Google consent/popup cancellation/retry, mobile and keyboard
Google flows, new-account onboarding, returning-account navigation, and SCRUM-16
integration. Native Google popup dismissal does not set a busy application state;
the user can select the official button again. This is implementation intent,
not a claim of completed real-provider QA.

Refresh tokens are revoked at logout; already-issued access tokens remain valid
until their existing expiry. Local storage remains the project's existing token
storage policy, not an XSS-resistant credential store.
