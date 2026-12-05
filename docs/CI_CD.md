# CI/CD pipeline

StudySync is tested and deployed by GitHub Actions. **Production only ever receives a commit that passed lint, all 289 tests and a production build.** Neither Render nor Vercel deploys on its own.

| File | Purpose |
|---|---|
| [`.github/workflows/ci.yml`](../.github/workflows/ci.yml) | Continuous integration on every PR. Continuous deployment and smoke test on `main` |
| [`.github/workflows/uptime.yml`](../.github/workflows/uptime.yml) | Uptime monitoring every 30 minutes |
| [`render.yaml`](../render.yaml) | API service definition. `autoDeploy: false` |
| [`client/vercel.json`](../client/vercel.json) | SPA rewrites. `git.deploymentEnabled.main: false` turns off Vercel's own production deploys (PR previews still work) |
| [`server/package.json`](../server/package.json) → `jest.coverageThreshold` | Minimum coverage. CI fails below it |

## How it flows

```
 feature branch ──► pull request ──────────────────────────────► merge to main
                        │                                             │
                        ▼                                             ▼
              ┌──────────────────────┐                 ┌──────────────────────┐
              │ API — lint & test    │                 │ API — lint & test    │
              │ Web — lint,test,build│                 │ Web — lint,test,build│
              └─────────┬────────────┘                 └─────────┬────────────┘
                        │ must pass                              │ both pass
                        ▼                                ┌───────┴────────┐
                 ✅ "Merge" button                        ▼                ▼
                    enabled                       Deploy API        Deploy web
                                                  (Render hook,     (Vercel CLI,
                                                   exact commit)     prebuilt)
                                                          └───────┬────────┘
                                                                  ▼
                                                           Smoke test prod
                                                  (/api/health reports this commit,
                                                   web app + deep link load)
```

### Jobs in `ci.yml`

| Job | Runs on | Steps |
|---|---|---|
| **API — lint & test** | every PR and push | `npm ci` → ESLint → Jest unit + integration tests with coverage (fails under thresholds) → uploads the coverage report as an artifact |
| **Web — lint, test & build** | every PR and push | `npm ci` → ESLint → Vitest unit, component and page-integration tests with coverage (fails under thresholds) → uploads the `web-coverage` report → `vite build` (catches import and build errors) |
| **Deploy API → Render** | push to `main` only, after both test jobs pass | `POST` to the Render deploy hook with `&ref=<sha>`, so Render deploys *exactly* the commit that was tested, even if newer commits have landed since |
| **Deploy web → Vercel** | push to `main` only, after both test jobs pass | `vercel pull` (production settings and `VITE_API_URL`) → `vercel build --prod` → `vercel deploy --prebuilt --prod`. The artifact that was built is the one that ships |
| **Smoke test production** | after both deploys | Polls `/api/health` for up to 10 min until it returns `"status":"ok"` **and** `"commit":"<this sha>"`, then checks that `/` and `/dashboard` return the SPA |

Other details:

- **`concurrency`**: a newer push to a PR cancels the outdated run. Runs on `main` are never cancelled mid-deploy.
- **`environment: production`**: deploy jobs use a GitHub *environment*, so you can add required reviewers (manual approval) or deployment branch rules later without changing the workflow.
- **Graceful when unconfigured**: if a secret is missing, the deploy step is skipped with a yellow warning instead of failing, so the pipeline is green on a fresh fork.
- **`workflow_dispatch`**: *Actions → CI/CD → Run workflow* re-runs tests and redeploys `main` by hand (for example after changing an environment variable).

## How the automation improves the workflow

| Before (Sprint 1) | Now | Why it matters |
|---|---|---|
| Render and Vercel deployed every push to `main` the moment it landed, in parallel with CI | Deploys wait for CI, and only a commit that passed everything is shipped | The "pushed a feature and the app crashed" scenario can't happen silently: a failing test blocks the deploy, and the live app stays on the last good version |
| You found out the deploy was broken when a user did | The smoke test fails the run if the new API isn't healthy within 10 minutes | Broken deploys are visible in GitHub (red ❌ + email) within minutes |
| No signal between pushes | The uptime monitor checks production every 30 minutes | A crashed API, an expired Atlas password or a Render outage is caught even when nobody is pushing |
| Coverage could quietly drop | Coverage thresholds fail CI | Untested code can't accumulate unnoticed |
| Reviewers had to pull a branch to try it | Vercel posts a preview URL on each PR; CI status is on the PR | Faster, safer reviews |
| The API and the web app could deploy different commits | Both deploy the same tested SHA, and the smoke test checks the API serves it | No mismatched frontend/backend versions |

## One-time setup (≈15 minutes)

Do this once after the app is deployed for the first time ([DEPLOYMENT.md](DEPLOYMENT.md)).

### 1. Render deploy hook

1. Render dashboard → `studysync-api` → **Settings** → **Deploy Hook** → copy the URL (it looks like `https://api.render.com/deploy/srv-…?key=…`).
2. Make sure **Settings → Build & Deploy → Auto-Deploy** is **No**. `render.yaml` sets this for Blueprint services; check it if you created the service by hand.

### 2. Vercel token and project IDs

1. <https://vercel.com/account/tokens> → **Create** a token (scope: your account) → copy it.
2. On your computer, in the repo root:
   ```bash
   npx vercel login
   npx vercel link        # pick your existing studysync project
   cat .vercel/project.json
   ```
   Copy `orgId` and `projectId`. The `.vercel/` folder is git-ignored. Don't commit it.
3. In the Vercel project → **Settings → General**, make sure **Root Directory** is `client`.

### 3. GitHub secrets and variables

GitHub repo → **Settings → Secrets and variables → Actions**:

| Kind | Name | Value |
|---|---|---|
| Secret | `RENDER_DEPLOY_HOOK_URL` | the Render deploy hook URL |
| Secret | `VERCEL_TOKEN` | the Vercel token |
| Secret | `VERCEL_ORG_ID` | `orgId` from `.vercel/project.json` |
| Secret | `VERCEL_PROJECT_ID` | `projectId` from `.vercel/project.json` |
| Variable | `API_URL` | `https://<render-service>.onrender.com` (no trailing slash) |
| Variable | `WEB_URL` | `https://<your-app>.vercel.app` |

Secrets are encrypted and masked in logs. Variables are plain configuration.

### 4. Protect `main`

GitHub repo → **Settings → Branches → Add branch ruleset** (or *classic rule*) for `main`:

- ✅ Require a pull request before merging
- ✅ Require status checks to pass: **API — lint & test** and **Web — lint, test & build**
- ✅ Block force pushes

Now a red check physically disables the merge button.

### 5. Prove it works

1. Create a branch, change some text, and open a PR. Both checks run, and Vercel comments a preview URL.
2. Merge it. In **Actions**, watch the run: *test → deploy API + deploy web → smoke test* all go green.
3. Open `<API_URL>/api/health`: `commit` equals the merge commit's SHA.
4. For a failure demo: on a branch, break a test (for example change an expected value in `planner.test.js`) and open a PR. CI goes red and **Merge** is blocked. Close the PR.

Screenshots of steps 2 and 4 make good evidence for the Sprint 3 submission.

## Monitoring

`uptime.yml` runs at :07 and :37 past every hour (and on demand):

- `GET <API_URL>/api/health` must return **200**. That includes a live MongoDB connection, because the endpoint returns **503** if the database is down. One retry absorbs a Render free-tier cold start.
- `GET <WEB_URL>` must return 200.

If either check fails, the run fails and GitHub emails the repository owner (Settings → Notifications → Actions). The run history in **Actions → Uptime monitor** is a simple availability log.

> GitHub may delay scheduled runs by a few minutes at busy times, and it pauses schedules in repos with no activity for 60 days. For anything beyond a class project, add a dedicated service such as UptimeRobot pointing at `/api/health`.

What to do when the pipeline or the monitor goes red is covered in [DEBUGGING.md](DEBUGGING.md#5-cicd-and-deployment-failures).
