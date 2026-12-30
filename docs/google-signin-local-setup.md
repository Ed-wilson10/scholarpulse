# Google sign-in: teammate setup

The Google button is implemented in PR #43 (`feat/web-google-signin`). Until that
PR merges, `main` does not include the button. To review it:

```powershell
git fetch origin
git switch feat/web-google-signin
git pull --ff-only
```

Environment files are ignored by Git; pulling the branch does not configure them.
Add the following public client ID to your existing environment files, preserving
all other settings. No client secret is required.

`frontend/.env.local`:

```env
NEXT_PUBLIC_GOOGLE_CLIENT_ID=723330386186-79im3a0s856qqcfau076r7der6j9subr.apps.googleusercontent.com
```

`backend/.env`:

```env
GOOGLE_CLIENT_ID=723330386186-79im3a0s856qqcfau076r7der6j9subr.apps.googleusercontent.com
```

Restart Django and Next.js after changing these files. For production previews,
run `npm run build` before `npm run start`: `NEXT_PUBLIC_*` values are embedded
at build time.

Open `/login` or `/register` on `http://localhost:3000` or
`http://127.0.0.1:3000`, the configured JavaScript origins. A different port or LAN
address needs its own authorized origin in Google Cloud.

## Diagnose what you see

- **No Google section:** wrong branch or an old frontend build.
- **Disabled button with “isn't configured yet”:** frontend client ID is missing
  from the running build.
- **Loading/error message:** check browser access to `accounts.google.com`;
  extensions or network filtering can prevent the Google script loading.
- **Backend 503:** check the backend client ID and restart Django.
- **409 asking for a password:** expected for an existing password account with
  the same email. Do not silently link accounts to bypass this guard.

The OAuth app is in Testing mode. If Google denies your account access, ask the
project owner to add your Google email as a test user. Do not share passwords,
2FA codes, ID tokens, or client secrets.

Known issue: the Google button iframe has logged an origin-related 403 even
while real popup sign-in succeeds; see `docs/qa-scrum-9.md`. This is not a claim
that every browser/account is verified.
