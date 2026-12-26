# Sprint 0 | Run ScholarPulse independently

**Demo goal:** each of five people starts Django and Next.js, opens one listing, stops both servers and repeats without reinstalling or asking an agent to operate the terminal.

[Lead #18](https://github.com/Ed-wilson10/scholarpulse/issues/18) · [Frontend #19](https://github.com/Ed-wilson10/scholarpulse/issues/19) · [Backend setup #20](https://github.com/Ed-wilson10/scholarpulse/issues/20) · [API testing #21](https://github.com/Ed-wilson10/scholarpulse/issues/21) · [QA #22](https://github.com/Ed-wilson10/scholarpulse/issues/22)

## Team baseline

Use a clean copy of main at `0065fbde98f900354b5094eb287d39ab02f66f97` for this comparison. PR #17 is separate. Check `git status` and `git rev-parse --short HEAD` first. Leave work in progress alone. If your commit differs, use a separate fresh folder for this test. From the parent folder:

```sh
git clone https://github.com/Ed-wilson10/scholarpulse.git scholarpulse-check
cd scholarpulse-check
git switch --detach 0065fbde98f900354b5094eb287d39ab02f66f97
```

Use that detached copy for testing only. Use a separate short-lived branch from up-to-date main for future changes, following [CONTRIBUTING.md](../CONTRIBUTING.md).

## First run only

Match CI with Python 3.13 and Node 22 with npm. Use Git and two terminals, each starting at the repository root. No Docker or AI key is needed for this SQLite exercise. Use a fresh local database. If POSTGRES_DB is set in your environment or backend/.env, stop and check with the backend pair before running migrations. Never point these steps at shared data. Seeding can overwrite matching demo records.

**Terminal A • Django.** In Windows PowerShell:

```powershell
cd backend
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py seed
.\.venv\Scripts\python.exe manage.py runserver
```

On macOS or Linux:

```sh
cd backend
python3.13 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed
.venv/bin/python manage.py runserver
```

Keep A open. Check [health](http://127.0.0.1:8000/health) and [the listings API](http://127.0.0.1:8000/api/opportunities/). Look for records in results. Use fictional accounts and local demo data only.

**Terminal B • Next.js.** Use the same commands on both platforms. Run npm ci in a clean test folder because it replaces installed packages.

```sh
cd frontend
npm ci
npm run dev
```

Open [the listings page](http://localhost:3000/opportunities), choose a type and open one listing. If there are no results, clear filters and switch off Open only. The sample deadlines are fixed. If still empty, check the API directly. The server fetch helper can return an empty list on a failed request. Check the two API URL settings in frontend/lib/api.ts against the actual server address.

## Daily restart

Press Ctrl+C in both terminals. From the repository root in two fresh terminals:

| Terminal | First command | Then run |
| --- | --- | --- |
| A on Windows | `cd backend` | `.\.venv\Scripts\python.exe manage.py runserver` |
| A on macOS/Linux | `cd backend` | `.venv/bin/python manage.py runserver` |
| B on either | `cd frontend` | `npm run dev` |

Choose one A row and the B row. Check health and open a listing again. Skip installation and seeding on ordinary restarts. For tests, use the same Python executable as terminal A with `manage.py check` and `manage.py test api -v 2` in backend. Stop Next.js before running `npm run build` in frontend.

## Working with Composio

Use your own GitHub connection. Give your agent this instruction after replacing NUMBER:

> Read Ed-wilson10/scholarpulse issue #NUMBER and the linked startup guide. Confirm the repository and commit. Explain my task and walk me through each command for my OS. Let me perform the restart. Separate observed results from assumptions. If you cannot see my terminal, ask for the first redacted error. Draft my issue update. Do not post, edit files, push, merge, deploy or reveal secrets.

Claim your issue yourself. Use comments to record **In progress**, **Blocked**, or **Ready for review**. Include your OS, commit, actual commands, expected and observed results, and one next action. Keep raw logs, private information and credentials out of public GitHub. Ask the peer named on your issue to confirm the evidence before closing. No application changes are needed for onboarding.

After everyone restarts successfully, demonstrate the student journey together and agree one next improvement. Review #17 before starting overlapping feature work.
