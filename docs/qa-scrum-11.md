# SCRUM-11 — dashboard integration QA

Tested 29 December 2026 with Playwright and the real local Django API.

- Profile completion and missing-field links use the API values, not a frontend estimate.
- Saved a Germany destination preference in the merged profile editor, followed
  View dashboard, and saw completion change from 64% to 73% and the real explanation
  “Matches your destination preference: Germany”.
- Saved items and deadline watchlist remain visible.
- Simulated recommendation 503: saved section remains usable; Retry matches restores
  real recommendations. Simulated empty results show the no-matches state.
- Simulated profile 401: login prompt replaces all private dashboard content.
- At 375px: no horizontal overflow in the tested account state.
- 30 frontend tests pass, including multi-page retrieval, later-page failure and
  recommendation error classification. CI now runs every frontend regression file.
- Production build passes.

Network failures, empty results and expiry above were deliberately intercepted in
Playwright; the profile-edit/recommendation integration used the real API.
Dashboard refreshes on mount, window focus, and auth/storage changes.

## Review follow-up — 30 December 2026 (commit 1319d63)

- “Retry matches” now calls only `fetchRecommendations()`: it no longer increments
  the full dashboard load counter or refetches the profile and opportunity pages.
  The existing dashboard stays mounted while retrying, and the button is disabled
  with `aria-busy` until the request settles.
- Playwright with a mocked first recommendation 503 and a delayed successful retry
  confirmed: recommendation requests went from 1 to 2, `/auth/me/` and
  `/opportunities/` request counts did not change, saved/profile sections stayed
  visible with no loading skeleton, the busy button was disabled while pending,
  and the error cleared to show matches after success.
- Production build and all 30 frontend tests pass on this branch. With #39 and #43
  integrated locally, 45 frontend tests pass.
- Onboarding-resume linking was verified on the local integration preview with #39;
  #39 remains Bright's PR to review and merge. SCRUM-11 is not moved to Done yet.
  Reviewer: Bright; this evidence does not replace peer approval.
