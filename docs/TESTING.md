# Testing strategy

**289 automated tests, all passing:** 118 for the API and 171 for the web app. They run on every pull request and every push to `main`, and nothing deploys unless all of them pass ([CI_CD.md](CI_CD.md)).

```bash
npm test                                  # everything (from the repo root)
npm run test:coverage --prefix server     # API tests + coverage table (fails under the thresholds)
npm run test:coverage --prefix client     # web tests + coverage table (fails under the thresholds)
npm run test:watch --prefix client        # UI tests in watch mode while developing
```

## The test pyramid

| Level | What it proves | Tools | Count |
|---|---|---|---|
| **Unit** | One function or module is correct on its own: the scheduler, strategies, the stats math, the timer state machine, date helpers, validators, the error handler, the API client, AuthContext, the `useTasks` hook | Jest, Vitest | 53 API-side + 73 client-side |
| **Integration (API)** | Real HTTP requests through the real Express app: middleware, validation, auth, services, the scheduler and repositories working together | Jest + Supertest | 65 |
| **Component** | React components behave correctly for a user: forms validate, buttons call the right handlers, a crash shows the recovery screen, an unreachable server keeps the session | Vitest + React Testing Library | 55 |
| **Integration (web)** | A whole screen with its real hooks, dialogs, toasts and router: add/complete/delete a task, delete a course with its tasks, browse the calendar, log a focus session. Only the HTTP modules are mocked | Vitest + React Testing Library | 43 |
| **End-to-end (manual + scripted)** | The whole deployed app works in a real browser | Checklist in [DEPLOYMENT.md](DEPLOYMENT.md#6-verification-checklist-do-this-on-the-live-urls), a Playwright run-through, and the CI/CD smoke test | — |

### Why the API integration tests need no database

`createApp()` receives its repositories as a dependency. In tests it gets `InMemoryRepository` instances that implement the same interface as `MongooseRepository` (the Repository pattern, [ARCHITECTURE.md §3.3](ARCHITECTURE.md#33-repository-serversrcrepositories)). The integration tests still exercise everything else for real: routing, JWT auth, express-validator, services, the EventBus cascade and the scheduler. The full suite runs in about 3 seconds with no network access. `tests/unit/mongooseRepository.test.js` covers the Mongoose-specific translation (ids, invalid ObjectIds).

## What is covered

### Critical business logic (unit)

| Area | File | Highlights |
|---|---|---|
| Scheduling engine | `server/tests/unit/planner.test.js` (18) | Never exceeds daily capacity; never schedules after the last study day; the noon cut-off for the due day; time-zone handling; overdue work first under every strategy; shortfall warnings; logged time is subtracted; totals add up |
| Strategies | same file | Deadline-first vs priority-first pick different tasks for the same day; balanced spreads 6 h as 2+2+2 while deadline-first front-loads it; every strategy has the same interface |
| Day arithmetic | `dayKeys.test.js` (5) | Impossible dates rejected (`2026-02-31`), month and year rollover, local day and hour from a UTC instant |
| Progress stats | `statsService.test.js` (6) | Zero-filled days, local-day bucketing, rolling week vs last week, streak rules, per-course totals |
| Auth | `authService.test.js` (8) | bcrypt hashing, generic login errors, constant-time login, no password hash in output |
| Tasks | `taskService.test.js` (7) | Due-date ordering, mass-assignment protection, cascade delete through the EventBus |
| Error handler | `errorHandler.test.js` (3) | 500s hide internals (even a leaked connection string) but carry the request id; 409/400 mapping |
| Focus timer | `client/src/features/focus/timerMachine.test.js` (14) | Every state transition; illegal events ignored; absolute end time (no drift); long break every N periods; "finish early" logs whole minutes; under a minute logs nothing |
| Calendar | `client/src/utils/calendar.test.js` (5) | Monday-start weeks, today/past flags, blocks and deadlines on the right local day, plan length capped at 60 days |

### Feature interactions (integration)

| Interaction | Test |
|---|---|
| Tasks → plan: completed and deleted tasks drop out of the plan | `plan.api.test.js` |
| Settings → plan: saved hours/day and strategy change the plan; a query parameter overrides them | `plan.api.test.js` |
| **Focus sessions → plan:** logging 50 min on a 2 h task leaves 1.5 h in the plan; logging the rest removes it | `sessions.api.test.js` |
| **Tasks + sessions → stats:** completing a task and logging time shows up in today's bar, the weekly totals, the streak and the course row | `stats.api.test.js` |
| Course delete → tasks (Observer cascade) | `courses.api.test.js`, `tasks.api.test.js` |
| User isolation across every feature: another user's plan, sessions and stats are empty, and they cannot log time on your task | each API file |
| **Web: route map + guards + layout:** every protected route sends visitors to login, signed-in users skip login, the sidebar navigates and logs out | `client/src/App.test.jsx` |
| **Web: tasks screen:** form → API → list stays sorted → toast; completing a task removes it from *To do*; filters come from the URL; delete needs confirmation | `TasksPage.test.jsx` |
| **Web: courses screen:** delete warns how many tasks go with it, then reloads the tasks the server soft-deleted | `CoursesPage.test.jsx` |
| **Web: calendar** combines the plan (SSS-5), tasks (SSS-4) and courses (SSS-3): today's block, deadline and load bar land in today's column; next week asks the planner for more days | `CalendarPage.test.jsx` |
| **Web: focus timer → sessions API:** start, pause, resume and *Finish & log* send the right minutes for the preselected task (fake clock) | `FocusPage.test.jsx` |

### Error handling and invalid input

Every endpoint has failure-path tests, not only the success case:

| Situation | Expected | Example test |
|---|---|---|
| No or invalid JWT | 401 | every API file's first test |
| Invalid fields | 422 with one message per field | `plan` (bad date, offset, days, strategy), `sessions` (minutes 0, 12.5 or 241; bad task id; bad start time), `stats`, `auth/me` |
| Logical errors | 422 | session starting in the future; logging time on someone else's or a deleted task |
| Empty update | 400 | `PATCH /api/auth/me` with `{}` |
| Mass assignment | ignored | `PATCH /api/auth/me` cannot change email or password hash |
| Malformed JSON | 400 | `auth.api.test.js` |
| Database down | `/api/health` 503 | `health.api.test.js` |
| Unexpected exception | generic 500 + request id, details only in the log | `errorHandler.test.js` |
| Client: out-of-range form input | inline error, no request sent | `PlanSettingsModal.test.jsx`, `validation.test.js` |
| Client: server field errors | shown next to the field | `PlanSettingsModal.test.jsx` |
| Client: render crash | recovery screen instead of a blank page | `ErrorBoundary.test.jsx` |
| Client: 500 from the API | message ends with "(ref <id>)" | `client.test.js` |
| Client: 502/503/504 from a gateway (API down) | "The server is unavailable right now…" | `client.test.js` |
| Client: API unreachable on page load | session kept, "Can't reach StudySync" screen, retry works; only a 401 logs out | `RouteGuards.test.jsx` |
| Client: duplicate email / course name (409) | message shown next to the field, dialog stays open | `RegisterPage.test.jsx`, `CourseFormModal.test.jsx` |
| Client: wrong password (401 on `/auth/login`) | generic error, user is **not** treated as logged out | `client.interceptors.test.js` |
| Client: 401 on any other request | session ends, back to login | `client.interceptors.test.js`, `AuthContext.test.jsx` |
| Client: load fails (timeout / 503) | error with a working *Try again* | `TasksPage.test.jsx`, `ProgressPage.test.jsx` |
| Client: save fails (completing a task, deleting a course, logging focus time) | error toast, nothing removed from the screen | `TasksPage.test.jsx`, `CoursesPage.test.jsx`, `FocusPage.test.jsx` |
| Client: estimated hours 0, 500 or empty | inline error, no request sent | `TaskFormModal.test.jsx` |

## Coverage

```
npm run test:coverage --prefix server
All files  | 94.95 % statements | 79.36 % branches | 95.69 % functions | 97.17 % lines
```

```
npm run test:coverage --prefix client
All files  | 92.5 % statements | 89.6 % branches | 80.2 % functions | 92.5 % lines
```

Both apps have **coverage thresholds** that fail CI: the API at 80/70/80/80 (in `server/package.json`) and the web app at 85/80/75/85 (in `client/vite.config.js`). Before Sprint 3's test expansion the web app only had tests for helpers and a few components; every screen now has an integration test.

`server/package.json` sets **coverage thresholds** (80 % statements, 70 % branches, 80 % functions, 80 % lines). If coverage drops below them, CI fails, so test debt cannot build up unnoticed. The HTML reports are uploaded as the `api-coverage` and `web-coverage` artifacts on every CI run (Actions → run → *Artifacts*).

## Meaningful failures

Tests are written so a failure explains itself:

- Test names state the rule: *"never plans a task after its last study day"*, not *"test 3"*.
- Assertions compare whole, readable values, e.g. `expect(days['2026-11-16']).toEqual({ Project: 2 })`, so the diff shows exactly which day got which hours.
- Time-dependent logic takes `now` as a parameter (planner, timer, stats), so tests never flake around midnight or depend on the time zone of the CI machine.
- Every API test builds a fresh app and an empty in-memory database, so tests cannot leak state into each other and can run in any order.

## Final application testing (Sprint 3)

Before release, every Sprint 3 story was exercised in a real browser (Chrome, desktop 1440 px and phone 390 px) against the running API with seeded data:

| Story | Acceptance check | Result |
|---|---|---|
| SSS-5 Study plan | Today's plan lists blocks within the daily limit; overdue work comes first; the warning names tasks that can't fit; changing settings re-plans immediately | Pass |
| SSS-6 Weekly calendar | Monday–Sunday with blocks and deadlines on the right days; previous/next week; stacked layout on phones | Pass |
| SSS-8 Focus timer | "Focus" from the plan preselects the task; countdown in the tab title; a finished 25-min period logs and the task's logged time updates; switches to a break | Pass (Playwright run with a fake clock) |
| SSS-10 Progress | Tiles show week-over-week change; chart tooltips on hover and keyboard focus; table view; per-course table; 30-day toggle | Pass |
| Edge cases | New account with no data (onboarding on the dashboard, empty states on Calendar, Focus and Progress), a task larger than the time available (warning), chart tooltip by mouse and keyboard, table view, 30-day range, settings change re-plans immediately | Pass |
| API down while signed in | Session kept, "Can't reach StudySync right now" with Try again / Log out | **Failed, then fixed** (see below) |

### Bug found during final testing

**Symptom.** With the API stopped (the same thing happens during a Render cold start that times out), reloading any page sent a signed-in user to the login screen and deleted their saved token, even though the token was still valid.

**Cause.** `AuthContext` restored the session with `authApi.me()` and called `logout()` on *any* failure, treating a network error the same as an expired token.

**Fix** (`fix/keep-session-when-offline`). Only a **401** logs the user out. Network errors, timeouts and 5xx set a new `'unreachable'` status: the token is kept, and the route guards show a screen with *Try again* and *Log out*. Gateway 5xx responses without an API error body now read "The server is unavailable right now" instead of "Request failed (500)". Three regression tests in `RouteGuards.test.jsx` lock this in: valid token → page, 401 → login with the token removed, unreachable → token kept → retry succeeds.

## Final acceptance run

On 5 December 2026 every user story was run end to end by [`scripts/acceptance_test.py`](../scripts/acceptance_test.py), a Playwright script that drives Chrome through the app like a student would. It ran against the production build and the in-memory API, and covers sign-up, login, courses, tasks, the study plan, the calendar, the focus timer, progress, error cases and the phone layout. Each check names the story it proves. When a check fails, the script prints why and saves a screenshot.

| Area | Checks | Result |
|---|---|---|
| Routing | Landing page loads · `/dashboard` while logged out redirects to `/login` · unknown URL shows the not-found page | Pass |
| SSS-1 Create an account | Invalid email, short password and mismatched confirmation show field errors · valid sign-up opens the dashboard · duplicate email rejected with a clear message | Pass |
| SSS-2 Log in | Wrong password shows one generic error · correct login opens the dashboard · session survives a reload · log out | Pass |
| SSS-3 Courses | Add · empty name rejected · edit · delete also removes that course's tasks | Pass |
| SSS-4 Tasks | Missing title/due date and negative hours rejected · listed in due-date order · mark complete · filter by course | Pass |
| SSS-5 / 6 / 8 / 10 | Today's plan shows blocks · calendar shows blocks and changes week · focus timer starts, pauses, resumes · progress tiles render | Pass |
| Phone (375 px) | No page scrolls sideways (all 10 routes measured) | **Failed, then fixed** (see below) |
| Console | No uncaught JavaScript errors | Pass |

**Result: 24 of 24 checks pass.**

### Second bug found: dashboard wider than a phone screen

**Symptom.** At 375 px the dashboard was 750 px wide, so the whole page scrolled sideways.

**Cause.** Below 1080 px the dashboard grid uses one `1fr` column. A `1fr` track can't shrink below its content's minimum width, so the 7-day strip (7 × 92 px on phones) widened the page instead of scrolling inside its card as intended.

**Fix** (`fix/mobile-week-strip`). The column is `minmax(0, 1fr)` and `.week-strip` has `min-width: 0`, so the strip scrolls inside its card. The acceptance script's phone check now guards against this regression.
