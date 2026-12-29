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

The onboarding-resume flow is still in Bright's draft PR #39 and is not claimed here.
Reviewer: Bright; this evidence does not replace peer approval.
