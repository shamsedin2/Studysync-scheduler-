# Debugging guide

How to find and fix problems in StudySync, from "the page is blank" to "CI is red". Start with the **symptom table**, then use the tools in sections 2–6.

## 1. Symptom → where to look

| Symptom | Most likely cause | Go to |
|---|---|---|
| Toast: *"Cannot reach the server…"* | API not running locally, wrong `VITE_API_URL` in production, or Render asleep / down | §3.1 |
| Toast: *"The server took too long… may be waking up"* | Render free tier cold start (≈30–50 s) | §3.1 |
| Toast ends with **"(ref 3f9a1c2b)"** | An unexpected server error. The ref is the request id | §2.1 |
| Logged out unexpectedly | Token expired (7 days) or `JWT_SECRET` changed | §3.2 |
| Full-page *"Can't reach StudySync right now"* | The session check couldn't reach the API (down or waking up). You're still signed in. Press *Try again* | §3.1 |
| Browser console: CORS error | `CLIENT_ORIGIN` doesn't match the frontend URL exactly | §3.3 |
| "Something went wrong" full-page screen | A React rendering error, caught by `ErrorBoundary` | §2.3 |
| Plan is empty although tasks exist | Tasks are completed, already covered by logged focus time, or all due beyond the days requested | §4.1 |
| Plan shows a task on the "wrong" day | Time-zone or due-time rule | §4.2 |
| "Not enough time before the deadline" | Real overload: hours/day too low or the estimate too high | §4.3 |
| Focus session not counted | Timer stopped in under 1 minute, or the request failed (error toast) | §4.4 |
| Progress chart empty | No focus sessions logged in the range yet | §4.5 |
| CI ❌ on a PR | Lint, test or build failure | §5.1 |
| Deploy job ⚠ "secret is not set" | GitHub secrets not configured | §5.2 |
| Smoke test ❌ | New API didn't become healthy, or the old commit is still serving | §5.3 |
| Uptime monitor email | Production API or database down | §5.4 |

## 2. Tools for finding the problem

### 2.1 Request ids: from a user's error to the exact log line

Every API response carries an `X-Request-Id` header. When something unexpected fails (HTTP 500), the API:

1. logs the full error with that id: `[3f9a1c2b] Unexpected error on GET /api/plan?…: TypeError: …` plus the stack trace
2. returns only a generic message plus the id: `{ "error": { "message": "Something went wrong…", "requestId": "3f9a1c2b" } }`
3. the UI shows it: *"Something went wrong. Please try again. (ref 3f9a1c2b)"*

To investigate, open Render → `studysync-api` → **Logs** and search for `3f9a1c2b`. You get the request line (method, URL, status, duration) and the stack trace.

Locally, it appears in the terminal running `npm run dev:server`. In the browser, DevTools → **Network** → the failed request → **Headers** → `x-request-id`.

### 2.2 Server logs

| Environment | Where | What you see |
|---|---|---|
| Local (`npm run dev:server`) | terminal | `morgan` dev lines: `GET /api/tasks 200 4.1 ms`, plus any errors |
| Production (Render) | Dashboard → Logs | `2026-11-16T21:04:11Z 3f9a1c2b GET /api/plan?… 200 14.2 ms`. Health checks are excluded to reduce noise |
| Startup problems | Render → Logs (first lines of a deploy) | `Missing required environment variables…`, `MongooseServerSelectionError`, `Failed to start server: …` |

Operational errors (validation, 404 and so on) are **not** logged as errors. They are expected, and the client gets a precise message. Only unexpected ones are logged with a stack trace.

### 2.3 Browser tools

- **Console**: `ErrorBoundary` logs `StudySync crashed while rendering:` with the error and the **component stack** (which component threw). In development, the crash screen also shows the stack.
- **Network tab**: filter by `/api/`. Check the status code, then **Response** for `error.message` and `error.details` (field-level validation messages).
- **Application → Local Storage**: `studysync.token` (the session) and `studysync.focusSettings` (timer lengths). Deleting the token logs you out, which is a quick way to test the auth flow.
- **React DevTools**: inspect `AuthProvider` (user, status) and page state (`usePlan`, `useSessions`).

### 2.4 Health check

```bash
curl -i https://<api>/api/health
```

| Response | Meaning |
|---|---|
| `200` `"status":"ok"`, `"database":"up"` | API and MongoDB fine |
| `503` `"status":"degraded"`, `"database":"down"` | API running but lost MongoDB. See §3.4 |
| No response for ~50 s, then 200 | Cold start (free tier) |
| Connection refused / 502 | API crashed or is redeploying. Check Render → Events and Logs |

`commit` shows which Git commit is live, which answers "is my fix actually deployed?"

### 2.5 Reproducing without a database

```bash
npm run dev:memory --prefix server   # real API, in-memory storage, data cleared on stop
npm run dev:client
```

If a bug happens here too, it is in the code rather than in Atlas or environment configuration. If it only happens with MongoDB, suspect configuration, data shape or indexes.

### 2.6 Running and debugging tests

```bash
cd server
npx jest tests/unit/planner.test.js              # one file
npx jest -t "never plans a task after"           # tests whose name matches
npx jest --watch                                  # re-run on save
node --inspect-brk node_modules/.bin/jest --runInBand tests/api/plan.api.test.js
#   → open chrome://inspect, set breakpoints in src/

cd client
npx vitest run src/features/focus                 # one folder
npx vitest                                        # watch mode
```

When a planner test fails, the diff shows hours per day per task, e.g. `- { Project: 2 }  + { Project: 6 }`. That usually means the wrong strategy was used, or the cap for `daysLeft` was miscalculated.

## 3. Common setup and connection problems

### 3.1 "Cannot reach the server"

| Where | Check | Fix |
|---|---|---|
| Local | Is `npm run dev:server` (or `dev:memory`) running on port 5000? | Start it. Vite proxies `/api` to `localhost:5000` |
| Local, macOS | `Port 5000 already in use` | AirPlay Receiver uses 5000. Set `PORT=5050` in `server/.env` and change the proxy target in `client/vite.config.js` |
| Production | DevTools → Network: which host is called? | If it is the Vercel domain instead of Render, `VITE_API_URL` was missing **at build time**. Set it in Vercel and **redeploy** (Vite bakes env vars into the bundle) |
| Production | `<api>/api/health` slow then OK | Free-tier cold start. Retry. Open `/api/health` before a demo |

### 3.2 Logged out unexpectedly

The JWT expires after 7 days (`JWT_EXPIRES_IN`), and any 401 logs the user out. If **everyone** was logged out at once, `JWT_SECRET` changed on Render (for example the service was recreated). Logging in again fixes it.

### 3.3 CORS errors

`Access-Control-Allow-Origin` missing → `CLIENT_ORIGIN` on Render must equal the browser's origin **exactly**: `https`, no trailing slash, no path. Separate several origins with commas (e.g. production plus a preview URL). Save, and Render restarts.

### 3.4 Database errors

| Log message | Fix |
|---|---|
| `MongooseServerSelectionError` / timeout | Atlas → Network Access must include `0.0.0.0/0` (Render IPs change) or your current IP locally |
| `bad auth : authentication failed` | Wrong user or password in `MONGODB_URI`. URL-encode special characters (`@` → `%40`, `#` → `%23`) |
| `Missing required environment variables: MONGODB_URI, JWT_SECRET` | Create `server/.env` from `.env.example`, or set the variables on Render |
| Health `503` after working fine | Atlas cluster paused (free clusters pause after long inactivity) or the password was rotated. Resume or update, then redeploy |

## 4. Feature-specific issues

### 4.1 The study plan is empty

The plan only includes **open** tasks with **remaining** hours (estimate minus logged focus time). Check, in order:

1. Are the tasks completed? Completed tasks are excluded.
2. Has focus time already covered the estimate? *Focus* page → task card: "2 h logged of 2 h estimated". Raise the estimate if more work is needed.
3. Is everything due far ahead? Under **Balanced**, a 2 h task due in 3 weeks gets only 0.5 h on some days. Check *Calendar → next week*.
4. Call the API directly to see the raw plan:
   ```bash
   TOKEN=...   # DevTools → Application → Local Storage → studysync.token
   TODAY=$(node -e "const d=new Date();console.log(d.toLocaleDateString('en-CA'))")
   TZOFF=$(node -e "console.log(new Date().getTimezoneOffset())")
   curl -H "Authorization: Bearer $TOKEN" \
     "http://localhost:5000/api/plan?today=$TODAY&tzOffset=$TZOFF&days=14"
   ```
   (or copy the request from DevTools → Network → `plan?…` → *Copy as cURL*)

### 4.2 A task's blocks appear on an unexpected day

- **Due-day rule:** a task due **before 12:00 PM** (like a 9 AM exam) can't be studied on its due day, so its blocks end the day before. A task due 11:59 PM can be studied that day. This is intentional: see `SAME_DAY_CUTOFF_HOUR` in `planner.js`.
- **Time zone:** the client sends `today` and `tzOffset`. If they are wrong (for example the system clock is off), days shift. Compare the request's `today` with the real date.
- **Overdue first:** overdue work always comes first, whatever the strategy, so it can push other blocks to later days.

### 4.3 "Not enough time before the deadline"

This is a real conflict, not a bug: the remaining hours don't fit into *hours per day × days left* after earlier deadlines take their share. Options: raise **Study hours per day** (Plan settings), lower the task's estimate, switch to **Deadline first**, or accept the shortfall shown in the warning.

### 4.4 Focus time not saved

- Stopping a focus period in **under 1 minute** logs nothing, by design.
- The toast says *"Could not save this session: …"*: the request failed. The message says why. *"Choose one of your tasks"* means the task was deleted while the timer was running.
- The countdown in a background tab keeps correct time (it uses an absolute end time), but the browser may delay the final tick until the tab is focused again. The session is logged then.
- Timer lengths are stored per device (`localStorage` → `studysync.focusSettings`). Delete that key to reset to 25/5/15.

### 4.5 Progress shows zeros

Charts count **focus sessions**, so tasks alone don't add focus minutes. Log a session on the Focus page. "This week" is the rolling last 7 days, not Monday–Sunday. The streak survives until the end of the day after your last session.

## 5. CI/CD and deployment failures

### 5.1 A CI check is red on a pull request

Open the PR → **Checks** → the failing job → the red step:

| Step | Typical cause | Reproduce locally |
|---|---|---|
| `npm ci` | `package.json` changed without updating `package-lock.json` | `npm install` in that folder, then commit the lockfile |
| `npm run lint` | Unused variable, missing hook dependency | `npm run lint` |
| Tests | A real regression, or a test that relied on the current date | `npm test`. Use injectable `now` instead of `Date.now()` in logic |
| Coverage threshold | New code without tests | `npm run test:coverage --prefix server` shows uncovered lines |
| `npm run build` (web) | Import of a missing file, or a case mismatch (`./Button` vs `./button`) that works on macOS but not on Linux | `npm run build --prefix client` |

### 5.2 Deploy job shows ⚠ "secret is not set"

The pipeline skipped deploying because `RENDER_DEPLOY_HOOK_URL` or `VERCEL_TOKEN` is missing. Add them as described in [CI_CD.md → One-time setup](CI_CD.md#one-time-setup-15-minutes).

| Deploy error | Fix |
|---|---|
| Render hook `401` / `404` | The hook was regenerated. Copy the new URL into the secret |
| `vercel pull` "Project not found" | `VERCEL_ORG_ID` / `VERCEL_PROJECT_ID` don't match the token's account. Re-run `vercel link` |
| `vercel build` can't find `package.json` | Vercel project **Root Directory** must be `client` |

### 5.3 Smoke test fails

The log prints each health response:

- `"commit":"<older sha>"` for 10 minutes: Render is still building or the build failed. Check Render → Events → the failed deploy's logs (usually a missing environment variable or an `npm ci` failure).
- `"status":"degraded"`: the new version can't reach MongoDB. See §3.4.
- Web check fails: the Vercel deploy failed or the `WEB_URL` variable is wrong.

The previous version keeps serving on both Render and Vercel until a new deploy succeeds, so users aren't affected. To roll back, use Render → *Deploys → Rollback* and Vercel → *Deployments → … → Promote* on the last good one, or `git revert` the bad commit and merge it.

### 5.4 Uptime monitor alert

1. Open `<api>/api/health` yourself. If it is 200, it was a transient blip or a slow cold start. Check the next scheduled run.
2. 503 with `database: down`: go to §3.4 (Atlas paused, password rotated, network access changed).
3. No response: Render → Events (crash loop? out of free hours?) and Logs (`Uncaught exception, exiting:`).

## 6. Writing a bug report

Include the **ref / request id**, what you clicked, what you expected, what happened, the browser, and the time (with time zone). The request id plus the time is enough to find the server-side stack trace in seconds.
