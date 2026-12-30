# SCRUM-16 — password visibility QA

Tested on 29 December 2026 using the local Next.js preview and Playwright.

- Login and signup passwords start hidden.
- Show/Hide uses one input: value, name and autocomplete identity are preserved.
- Pointer activation preserves input focus and selection (characters 4–8).
- Space activates the focused toggle; keyboard focus stays on the button.
- Toggle is `type="button"` and does not submit the form.
- Labels switch between Show password and Hide password; `aria-pressed` reflects visibility.
- Login retains `current-password`; signup retains `new-password`.
- At 390 × 844, no horizontal overflow; toggle target measured approximately 67 × 47 pixels.
- Production frontend build passed.

Password-manager autofill with a real installed manager was not tested. The existing
autocomplete semantics are preserved; no claim of third-party-manager certification is made.

Integration with SCRUM-9 will be checked again when Google sign-in is connected.
Peer reviewer: Bright. This evidence is not peer approval.
