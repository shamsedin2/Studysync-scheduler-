# StudySync Scheduler

**A study planner for college students. Add your courses and deadlines; StudySync plans your study hours day by day, times your focus sessions, and shows how you're progressing.**

StudySync Scheduler (SSS) is a full-stack web app built with React, Node.js/Express and MongoDB. Every change is linted and tested (289 automated tests), and GitHub Actions deploys a commit only after all of them pass.

| | |
|---|---|
| **Live app** | [studysync-scheduler.vercel.app](https://studysync-scheduler.vercel.app) |
| **API** | Express API on Render, health check at `/api/health` ([deployment guide](docs/DEPLOYMENT.md)) |
| **Jira board** | [SSS backlog & sprint board](https://holyfamily-team-b9c5ga15.atlassian.net/jira/software/projects/SSS/boards/36/backlog) · story-by-story notes in [docs/SPRINTS.md](docs/SPRINTS.md) |
| **Source code** | [github.com/shamsedin2/Studysync-scheduler-](https://github.com/shamsedin2/Studysync-scheduler-) · [pull requests](https://github.com/shamsedin2/Studysync-scheduler-/pulls?q=is%3Apr) |
| **Author** | Shamseldin Adam, Holy Family University |
| **Version** | 1.0.0 (Sprint 3 release) |

![Dashboard with today's study plan](docs/screenshots/dashboard.png)

---

## Contents

1. [Features](#features)
2. [Screenshots](#screenshots)
3. [Tech stack](#tech-stack)
4. [Architecture overview](#architecture-overview)
5. [Design patterns](#design-patterns)
6. [Project structure](#project-structure)
7. [Getting started](#getting-started)
8. [Usage](#usage)
9. [Testing](#testing)
10. [CI/CD and deployment](#cicd-and-deployment)
11. [Git workflow](#git-workflow)
12. [Troubleshooting](#troubleshooting)
13. [Known limitations](#known-limitations)
14. [Roadmap](#roadmap)
15. [Documentation index](#documentation-index)

---

## Features

| Sprint | Story (Jira) | Feature | Acceptance criteria met |
|---|---|---|---|
| 1 | **SSS-1** ([SSS-68](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-68)) | Create an account | Email + 8-character password creates an account and opens the dashboard · duplicate emails rejected · passwords hashed with bcrypt |
| 1 | **SSS-2** ([SSS-69](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-69)) | Log in and stay logged in | Valid credentials return a JWT · one generic error for wrong credentials · session lasts 7 days |
| 1 | **SSS-3** ([SSS-70](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-70)) | Manage courses | Create, edit and delete courses with name, color and credit hours · shown on the dashboard and as task filters |
| 1 | **SSS-4** ([SSS-71](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-71)) | Manage tasks | Title, course, type, due date, priority and estimated hours · listed in due-date order · mark complete · validated before saving |
| 2 | **SSS-5** ([SSS-72](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-72)) | Automatic study plan | Remaining hours of every open task are split into daily blocks before the deadline · never more than your hours per day · overdue work first · warns when a task can't fit · three strategies (Balanced, Deadline first, Priority first) |
| 2 | **SSS-6** ([SSS-73](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-73)) | Weekly calendar | Monday–Sunday view of study blocks and deadlines · daily load vs capacity · browse weeks · stacked layout on phones |
| 2 | **SSS-8** ([SSS-75](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-75)) | Focus timer | Pomodoro focus and break periods · pick the task you're working on · finished periods are logged and reduce that task's remaining planned hours · finish early, pause, skip break |
| 3 | **SSS-10** ([SSS-77](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-77)) | Progress charts | Focus time and tasks completed this week vs last week · study streak · daily focus chart · progress per course |

Story numbers in this repo (SSS-1 to SSS-10) are the working keys used in branch names and commits. The same stories are SSS-68 to SSS-77 on the Jira board; the full mapping is in [docs/SPRINTS.md](docs/SPRINTS.md#jira-key-mapping).

Also included:

- **Production-ready error handling**: every response carries a request id; unexpected errors show a short "ref" the user can report, and the full detail is in the server log. A crash screen replaces blank pages.
- **Monitoring**: `/api/health` reports version, deployed commit, uptime and database status (503 when the database is down), checked every 30 minutes by an uptime workflow.
- **Responsive and accessible**: 360 px phones to desktop, keyboard navigation, visible focus, labelled form errors, chart tooltips on keyboard focus with a table view, reduced-motion support.
- **Security**: bcrypt, JWT, Helmet, restricted CORS, rate-limited login, server-side validation everywhere, mass-assignment protection, and users only ever see their own data.

## Screenshots

| Weekly calendar | Focus timer |
|---|---|
| ![Calendar](docs/screenshots/calendar.png) | ![Focus timer](docs/screenshots/focus.png) |

| Progress | Calendar on a phone |
|---|---|
| ![Progress](docs/screenshots/progress.png) | <img src="docs/screenshots/mobile-calendar.png" alt="Calendar on a phone" width="260"> |

<details>
<summary>Sprint 1 screens (courses, tasks, validation)</summary>

| Landing page | Courses |
|---|---|
| ![Landing](docs/screenshots/landing.png) | ![Courses](docs/screenshots/courses.png) |

| Tasks (grouped by urgency) | Task form with validation |
|---|---|
| ![Tasks](docs/screenshots/tasks.png) | ![Task form](docs/screenshots/task-form-validation.png) |

| Filtering by course | Delete confirmation |
|---|---|
| ![Filtered](docs/screenshots/tasks-filtered.png) | ![Delete course](docs/screenshots/delete-course.png) |

| Registration validation | Generic login error |
|---|---|
| ![Register](docs/screenshots/register-validation.png) | ![Login error](docs/screenshots/login-error.png) |

</details>

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite 6, React Router 6, Axios, plain CSS design system, hand-built SVG chart |
| Backend | Node.js 20+, Express 4, express-validator, Helmet, express-rate-limit, morgan |
| Database | MongoDB Atlas + Mongoose 8 |
| Auth | JSON Web Tokens (7-day expiry), bcrypt password hashing |
| Testing | Jest + Supertest (API), Vitest + React Testing Library (UI), Playwright (browser run-through) |
| CI/CD | GitHub Actions → Render (API) and Vercel (frontend), smoke test, uptime monitor |

## Architecture overview

![Architecture](docs/architecture-diagram.png)

The React single-page app talks to a stateless REST API over HTTPS. The API is organized in strict layers, and each layer only talks to the one below it:

```
HTTP request
  → middleware      helmet, cors, request id, logging, JSON parsing
  → routes/         URL + middleware chain (authenticate → validate)
  → controllers/    translate HTTP ↔ service calls                 (MVC "C")
  → services/       business rules: ownership, sorting, planning, stats
      └ scheduling/ planner + Strategy objects (pure functions)
  → repositories/   data access behind a storage-agnostic interface
  → models/         Mongoose schemas → MongoDB Atlas               (MVC "M")
```

**How the study plan works.** The plan is computed on every request from your open tasks, minus the focus time already logged on them, using your hours per day and chosen strategy. Day by day from today, overdue work goes first, and then the strategy decides which task gets the remaining hours and how much. A task due in the afternoon or evening can still be worked on that day; a morning deadline (such as a 9 AM exam) must be done the day before. Because nothing is stored, the plan is never out of date. Details: [ARCHITECTURE.md §4](docs/ARCHITECTURE.md#4-the-scheduling-engine-sss-5).

Full write-up, including the request lifecycle, data model, security and the decision log: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** · API reference: **[docs/API.md](docs/API.md)**

## Design patterns

| Pattern | Where | Why it was chosen |
|---|---|---|
| **Strategy** | `server/src/services/scheduling/strategies.js` | Students plan differently. Each planning approach (*Balanced*, *Deadline first*, *Priority first*) is an object with the same `order` + `dailyCapUnits` interface. The scheduler is written once against that interface, so adding a strategy means adding one object; the algorithm, API and validation don't change. Each strategy is unit-tested on its own. |
| **State** | `client/src/features/focus/timerMachine.js` | What each timer button does depends on the timer's state (idle / running / paused) and phase (focus / break). A transition table makes the rules explicit and ignores illegal events, so the UI can't reach an impossible state (e.g. paused *and* running). It's a pure reducer, so all 14 transitions are tested. |
| **Repository** | `server/src/repositories/` | Services don't depend on Mongoose. Tests swap in an in-memory store, so 118 API tests run in about 3 s with no database. |
| **Observer (pub/sub)** | `server/src/utils/EventBus.js` | Deleting a course publishes `course.deleted`, and the task service soft-deletes that course's tasks. Neither module imports the other. |
| **Dependency injection / composition root** | `server/src/container.js`, `createApp()` | All wiring happens in one place, so every layer can be tested on its own and swapped (production vs tests). |
| **Factory** | `AppError.notFound()`, `AppError.validation()` … | Consistent HTTP status codes and user-safe messages. |
| Chain of Responsibility, MVC, Provider/Context, custom hooks | Express middleware, routes → controllers → services, `AuthContext`, `usePlan`, `useSessions` | Separation of concerns, and pages never call the API directly. |

Each pattern is also explained in code comments at the place where it is used. The longer justification, with the alternatives considered, is in [ARCHITECTURE.md §3](docs/ARCHITECTURE.md#3-design-patterns).

## Project structure

```
studysync-scheduler/
├── client/                         React SPA (Vite) → Vercel
│   ├── src/
│   │   ├── api/                    Axios instance + endpoint modules (auth, courses, tasks, plan, sessions, stats)
│   │   ├── components/             ui/ (Button, Field, Modal…) and layout/ (shell, route guards, ErrorBoundary)
│   │   ├── context/                AuthContext, ToastContext
│   │   ├── features/
│   │   │   ├── courses/ tasks/     Sprint 1 components
│   │   │   ├── plan/               TodayPlan, PlanSettingsModal            (SSS-5)
│   │   │   ├── focus/              timerMachine (State pattern)            (SSS-8)
│   │   │   └── progress/           FocusChart, chartScale                  (SSS-10)
│   │   ├── hooks/                  useCourses, useTasks, usePlan, useSessions
│   │   ├── pages/                  Landing, Login, Register, Dashboard, Courses, Tasks,
│   │   │                           Calendar (SSS-6), Focus (SSS-8), Progress (SSS-10)
│   │   ├── styles/                 design tokens, page styles, planner.css (Sprint 3 screens)
│   │   └── utils/                  validation, dates, calendar, task stats (+ tests)
│   └── vercel.json                 SPA rewrites; production deploys come from CI
├── server/                         Express REST API → Render
│   ├── src/
│   │   ├── config/                 env + database connection
│   │   ├── constants/              shared enums
│   │   ├── controllers/            HTTP adapters
│   │   ├── middleware/             authenticate, validate, requestId, errorHandler
│   │   ├── models/                 User, Course, Task, StudySession (Mongoose)
│   │   ├── repositories/           Mongoose + in-memory implementations
│   │   ├── routes/                 /api/auth, courses, tasks, plan, sessions, stats
│   │   ├── services/               auth, token, course, task, plan, session, stats
│   │   │   └── scheduling/         planner.js + strategies.js (Strategy pattern)
│   │   ├── utils/                  AppError, EventBus, asyncHandler, dayKeys
│   │   ├── validators/             express-validator rule sets
│   │   ├── app.js                  app factory (no DB needed)
│   │   ├── container.js            composition root
│   │   ├── server.js               production entry point (health check, graceful shutdown)
│   │   └── demoServer.js           in-memory demo entry point
│   └── tests/                      unit/ and api/ (Jest + Supertest)
├── docs/                           architecture, API, CI/CD, debugging, testing, deployment, workflow
├── .github/workflows/              ci.yml (CI/CD) and uptime.yml (monitoring)
├── scripts/                        publish Sprint 1 / Sprint 3 history as GitHub pull requests
└── render.yaml                     Render blueprint for the API
```

## Getting started

### Prerequisites

- **Node.js 20 or newer** (`node -v`)
- **Git**
- A free **[MongoDB Atlas](https://www.mongodb.com/atlas)** cluster. You can skip this at first and use demo mode (below).

### 1. Clone and install

```bash
git clone https://github.com/<your-username>/studysync-scheduler.git
cd studysync-scheduler
npm run install:all          # installs server/ and client/ dependencies
```

### 2. Configure environment variables

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Edit `server/.env`:

| Variable | Example | Notes |
|---|---|---|
| `MONGODB_URI` | `mongodb+srv://user:pass@cluster.mongodb.net/studysync` | From Atlas → Connect → Drivers |
| `JWT_SECRET` | 96 random hex characters | `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | `7d` | Session length (SSS-2) |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Comma-separate several origins |
| `PORT` | `5000` | |

Leave `VITE_API_URL` empty in `client/.env` for local development; Vite proxies `/api` to `localhost:5000`.

### 3. Run it

Use two terminals:

```bash
npm run dev:server     # API on http://localhost:5000 (needs MONGODB_URI)
npm run dev:client     # web app on http://localhost:5173
```

**No database yet?** Start the API in demo mode. It runs the real API with in-memory storage, and the data is cleared when it stops:

```bash
npm run dev:memory --prefix server
```

### Scripts

| Where | Command | What it does |
|---|---|---|
| root | `npm run install:all` | Install both apps |
| root | `npm test` | Run the server and client test suites |
| root | `npm run lint` | ESLint both apps |
| server | `npm run dev` / `npm start` | API with nodemon / production start |
| server | `npm run dev:memory` | API with in-memory storage |
| server | `npm run test:coverage` | Jest with a coverage report (fails under the thresholds) |
| client | `npm test` / `npm run test:coverage` | Vitest once / with a coverage report (fails under the thresholds) |
| client | `npm run dev` / `npm run build` / `npm run preview` | Vite dev server / production build / preview the build |

## Usage

1. **Create an account** on `/register`.
2. **Add your courses** (the dashboard walks you through it the first time), then **add tasks** with due dates and estimated hours.
3. **Check today's plan** on the dashboard. Click **Settings** to set how many hours a day you can study and how to plan:
   - *Balanced*: a little of each task every day until it's due
   - *Deadline first*: finish the soonest-due task before starting the next
   - *Priority first*: high-priority work gets your hours first
4. **See the week** on **Calendar**. Blocks are colored by course, deadlines are marked with their time, and the bar shows how full each day is. Use the arrows to look ahead.
5. **Focus.** Press **Focus** on a plan block (or open **Focus**), then **Start**. When the 25-minute period ends, it's logged against the task, and the plan schedules that much less for it. **Finish & log** ends early and logs the minutes so far.
6. **Track progress** on **Progress**: this week vs last week, your streak, a daily chart (hover or Tab for exact values, or **Show as table**) and each course's progress.
7. **Tick tasks off** when they're done. They leave the plan immediately.

API example:

```bash
TOKEN=$(curl -s -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Sam","email":"sam@school.edu","password":"studysync2026"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')

curl "http://localhost:5000/api/plan?today=$(date +%F)&tzOffset=300&days=7" -H "Authorization: Bearer $TOKEN"
```

## Testing

**289 automated tests, all passing:** 118 API and 171 web.

| Suite | Tool | Tests | What's covered |
|---|---|---|---|
| API integration (`server/tests/api`) | Jest + Supertest | 65 | Every endpoint through the real app: success paths, validation (422), auth (401), ownership (404/422), duplicates (409), malformed JSON, health (200/503), request ids, and **feature interactions**: tasks → plan, settings → plan, focus sessions → plan, tasks + sessions → stats, course delete → tasks |
| API unit (`server/tests/unit`) | Jest | 53 | Scheduling engine and all three strategies, time-zone day math, stats math and streaks, auth, task ordering, EventBus, repository helpers, error handler |
| Web unit + component (`client/src`) | Vitest + React Testing Library | 128 | Focus timer state machine (every transition), calendar and date helpers, chart scale, validation, API client interceptors, AuthContext, `useTasks`, course and task forms, register and login pages, plan settings, today's plan, focus chart, ErrorBoundary, session restore when the server is down |
| Web integration (`client/src/pages`, `App.test.jsx`) | Vitest + React Testing Library | 43 | Every screen with its real hooks, dialogs and toasts (only HTTP mocked): route guards and navigation, tasks add/complete/filter/delete, course delete with its tasks, calendar = plan + tasks + courses, progress, focus timer logging a session |

**Approach.** API tests use the real Express app, middleware and services; only the storage is swapped for in-memory repositories (the Repository pattern), so the suite runs in about 3 seconds with no database. Logic that depends on time (planner, timer, stats) takes `now` as a parameter, so tests never flake around midnight or depend on the CI machine's time zone.

**Coverage:** API 95 % statements / 79 % branches / 96 % functions / 97 % lines; web app 92.5 % / 89.6 % / 80.2 % / 92.5 %. CI fails if either drops below its thresholds (API 80/70/80/80, web 85/80/75/85).

```bash
npm test                                  # everything
npm run test:coverage --prefix server     # API with a coverage table
npm run test:coverage --prefix client     # web app with a coverage table
```

**End-to-end acceptance:** `scripts/acceptance_test.py` drives Chrome through every user story, error case and the phone layout (24 checks, all passing; see [TESTING.md](docs/TESTING.md#final-acceptance-run)).

Every Sprint 3 story was also checked end to end in a real browser (desktop and phone sizes), including a scripted Playwright run of the focus timer with a fake clock. Full strategy, the error-handling test matrix and the final test log: **[docs/TESTING.md](docs/TESTING.md)**. How to track down failures: **[docs/DEBUGGING.md](docs/DEBUGGING.md)**.

## CI/CD and deployment

The API runs on **Render**, the frontend on **Vercel**, the database on **MongoDB Atlas**. **GitHub Actions is the only path to production:**

| Event | Pipeline (`.github/workflows/ci.yml`) |
|---|---|
| Pull request → `main` | Lint, tests and a production build for both apps. With branch protection, a red check blocks the merge |
| Push / merge to `main` | Same checks → **deploy the API** (Render deploy hook pinned to the tested commit) and **the web app** (`vercel deploy --prebuilt --prod`) → **smoke test**: wait until `/api/health` reports the new commit, and check the web app loads |
| Every 30 minutes | `uptime.yml` checks `/api/health` (including MongoDB) and the web app, and GitHub emails on failure |

**Why this matters:** in Sprint 1, Render and Vercel deployed every push the moment it landed, even if a test was failing. Now a broken feature can't reach users: the failing test blocks the deploy, the live app stays on the last good version, and a deploy that comes up unhealthy turns the run red within minutes.

- First deployment, step by step: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**
- Pipeline details, one-time secrets setup, and how it improves the workflow: **[docs/CI_CD.md](docs/CI_CD.md)**

## Git workflow

- `main` always holds deployable code. Every change arrives through a **feature branch** named after its Jira story (`feature/SSS-5-study-plan`) and is merged with a merge commit, so each story shows up as one unit in the history.
- Commits follow **Conventional Commits** (`feat(plan): …`, `ci: …`, `docs: …`). The subject says *what* changed and the body says *why*.
- Pull requests use `.github/pull_request_template.md`, and CI must pass before merging.

Sprint-by-sprint branch history and PR descriptions: **[docs/GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md)**.

```bash
git log --graph --oneline --all     # view the story-by-story history
```

## Troubleshooting

| Problem | Fix |
|---|---|
| `Missing required environment variables: MONGODB_URI, JWT_SECRET` | Create `server/.env` from `.env.example` and fill both in, or use `npm run dev:memory`. |
| `MongooseServerSelectionError` / connection timeout | In Atlas → Network Access, allow your IP (or `0.0.0.0/0` for Render). Check the username and password in the URI, and URL-encode special characters like `@` → `%40`. |
| Browser console shows a **CORS** error | `CLIENT_ORIGIN` on the API must exactly match the frontend URL: same protocol, no trailing slash. |
| "Cannot reach the server" in the app | Start the API (`npm run dev:server`). In production, check that `VITE_API_URL` is set in Vercel and redeploy, because Vite bakes env vars in at build time. |
| An error message ends with "(ref 3f9a1c2b)" | An unexpected server error. Search the server logs (Render → Logs) for that id to find the stack trace. See [DEBUGGING.md §2.1](docs/DEBUGGING.md#21-request-ids-from-a-users-error-to-the-exact-log-line). |
| First request after a while is slow / "server may be waking up" | Render's free tier sleeps after 15 min idle, and the first request takes about 30–50 s. Open `/api/health` before a demo. |
| Today's plan is empty but I have tasks | The tasks may be completed, already covered by logged focus time, or due far ahead (Balanced spreads them thinly). See [DEBUGGING.md §4.1](docs/DEBUGGING.md#41-the-study-plan-is-empty). |
| A 9 AM exam has no study blocks on its due day | By design: tasks due before noon must be finished the day before. |
| "Not enough time before the deadline" warning | Real overload. Raise *Study hours per day*, lower the estimate, or switch to *Deadline first*. |
| Focus session wasn't logged | Periods under 1 minute aren't logged. Otherwise the toast shows why the save failed. |
| Refreshing `/calendar` on Vercel gives 404 | Make sure `client/vercel.json` is deployed and Vercel's root directory is `client`. |
| CI is red / deploy skipped with a warning | See [DEBUGGING.md §5](docs/DEBUGGING.md#5-cicd-and-deployment-failures). Missing secrets skip deploys with a ⚠ instead of failing. |
| `Port 5000 already in use` (macOS) | AirPlay Receiver uses port 5000. Set `PORT=5050` in `server/.env` and update the proxy target in `client/vite.config.js`. |
| Tests fail after pulling | Run `npm run install:all` again to pick up new dependencies. |

More: **[docs/DEBUGGING.md](docs/DEBUGGING.md)** (symptom table, logs, request ids, health check, test debugging, CI failures).

## Known limitations

- **No drag-to-reschedule on the calendar.** The plan is computed, so moving a block by hand would be overwritten. A "pin this block" feature would be needed first.
- **Not built:** Google Calendar sync (SSS-7) and email reminders (SSS-9). Both need third-party credentials (Google OAuth, an email provider) and were moved to the roadmap ([SPRINTS.md](docs/SPRINTS.md#stories-not-completed)).
- **Logout is client-side.** A stolen token stays valid until it expires (7 days); there is no server-side revocation list.
- **The token is stored in `localStorage`.** An httpOnly cookie would be stronger against XSS.
- **No password reset or email verification** yet.
- **Soft-deleted items can't be restored from the UI.**
- **Render free-tier cold starts** make the first request after idle slow.
- **Focus timer settings are per device** (stored in the browser), unlike plan settings, which are saved to your account.

## Roadmap

- **Next:** Google Calendar sync (SSS-7, subscribing to the existing EventBus), email reminders (SSS-9), pin or drag study blocks, httpOnly cookie sessions, password reset
- **Later / capstone:** Canvas/Blackboard import, smarter time estimates from logged sessions, study groups, React Native app, TypeScript, Playwright end-to-end tests in CI

## Documentation index

| Document | What's in it |
|---|---|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Layers, request lifecycle, design patterns with justification, scheduling engine, data model, security, observability, decision log |
| [docs/API.md](docs/API.md) | Every endpoint, request and response |
| [docs/TESTING.md](docs/TESTING.md) | Test strategy, coverage, error-handling matrix, final application testing |
| [docs/DEBUGGING.md](docs/DEBUGGING.md) | How to find and fix common issues |
| [docs/CI_CD.md](docs/CI_CD.md) | Pipeline, setup, monitoring, how automation improves the workflow |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | First deployment and the production verification checklist |
| [docs/GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md) | Branching, commits, sprint history, publishing PRs |
| [docs/SPRINTS.md](docs/SPRINTS.md) | Every user story: acceptance criteria, completion notes, what changed, and why SSS-7 and SSS-9 were moved to the backlog |

---

© 2026 Shamseldin Adam. Built for the Application Development final project at Holy Family University.
