## Summary
Makes the app production-ready: errors can be traced, the API reports its health, a crash no longer shows a blank page, and **nothing deploys unless every test passes**.

## Jira story
Sprint 3: Testing, CI/CD and production readiness

## Changes
**CI/CD**
- `ci.yml`: PR → lint, test and build both apps. `main` → same checks → deploy the API (Render hook pinned to the tested SHA) and the web app (Vercel CLI, prebuilt) → smoke test until `/api/health` reports the new commit
- Render `autoDeploy: false`; Vercel production Git deploys off (previews kept)
- `uptime.yml`: health and web checks every 30 minutes
- Jest coverage thresholds fail CI if coverage drops; coverage uploaded as an artifact

**Monitoring and error handling**
- `X-Request-Id` on every response; 500s return a generic message plus the id, with the full error logged against it; the UI shows "(ref id)"
- Production request log; `/api/health` with version, commit, uptime and DB status (503 when down); graceful shutdown on SIGTERM
- React `ErrorBoundary` with a recovery screen

**Fixes**
- Courses sort case-insensitively (README known limitation)
- Removed the stale "Coming in Sprint 2" sidebar note

## How to test
- `npm test`: 5 health/request-id tests, 3 error handler tests, sort test, 2 ErrorBoundary tests, client ref test
- `actionlint .github/workflows/*.yml` passes
- After configuring secrets (docs/CI_CD.md): merge to `main` and watch Actions go green end to end

## Checklist
- [x] Tests added and passing
- [x] Lint passes
- [x] No secrets committed (all deploy credentials are GitHub secrets)
