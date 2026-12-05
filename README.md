# StudySync Scheduler

**A study planner for college students. Add your courses and deadlines, and see what to work on each day.**

StudySync Scheduler (SSS) is a full-stack web app built with React, Node.js/Express and MongoDB. This repository contains the **Sprint 1 MVP**: user accounts plus course and task management. Sprint 2 adds the automatic study plan, the weekly calendar, Google Calendar sync and a focus timer.

| | |
|---|---|
| **Live app** | [studysync-scheduler.vercel.app](https://studysync-scheduler.vercel.app) |
| **API** | Express API on Render (health check: `/api/health`, see the [deployment guide](docs/DEPLOYMENT.md)) |
| **Jira board** | [SSS backlog & sprint board](https://holyfamily-team-b9c5ga15.atlassian.net/jira/software/projects/SSS/boards/36/backlog) · Sprint 1: *StudySync Sprint 1 - Core Functionality (MVP)* |
| **Pull requests** | [All pull requests](https://github.com/shamsedin2/Studysync-scheduler-/pulls?q=is%3Apr) |
| **Author** | Shamseldin Adam, Holy Family University |

![Dashboard](docs/screenshots/dashboard.png)

---

## Contents

1. [Sprint 1 features](#sprint-1-features)
   - [Agile process and Jira traceability](#agile-process-and-jira-traceability)
2. [Screenshots](#screenshots)
3. [Tech stack](#tech-stack)
4. [Architecture & design patterns](#architecture--design-patterns)
5. [Project structure](#project-structure)
6. [Getting started](#getting-started)
7. [Usage](#usage)
8. [Testing](#testing)
9. [Deployment](#deployment)
10. [Git workflow](#git-workflow)
11. [Troubleshooting](#troubleshooting)
12. [Known limitations](#known-limitations)
13. [Roadmap](#roadmap)

---

## Sprint 1 features

Sprint goal: *a student can sign up, log in, and manage courses and tasks in a deployed app.*

| Jira story (repo key) | Feature | Acceptance criteria met |
|---|---|---|
| **[SSS-68](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-68)** (SSS-1) | Create an account | Email + 8-character password creates an account and opens the dashboard · duplicate emails rejected with a clear message · passwords hashed with bcrypt |
| **[SSS-69](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-69)** (SSS-2) | Log in and stay logged in | Valid credentials return a JWT and load the dashboard · wrong credentials show one generic error that does not reveal which field was wrong · session lasts 7 days unless you log out |
| **[SSS-70](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-70)** (SSS-3) | Manage courses | Create, edit and delete courses with name, color and credit hours · courses appear on the dashboard and as a filter on the task list |
| **[SSS-71](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-71)** (SSS-4) | Manage tasks | Create tasks with title, course, type, due date, priority and estimated hours · tasks listed in due-date order and can be marked complete · required fields validated before saving |

Also included:

- **Dashboard**: what's due in the next 7 days, the next five tasks, and progress for each course
- **Responsive and accessible**: works from 360 px phones to desktop, with keyboard navigation, visible focus, labelled form errors and support for reduced motion
- **Security**: bcrypt, JWT, Helmet headers, a restricted CORS origin, rate-limited login, server-side validation, and users can only ever see their own data
- **Soft delete**: deleted courses and tasks are marked, not erased, so they can be recovered

### Agile process and Jira traceability

Sprint 1 ran as the Jira sprint **StudySync Sprint 1 - Core Functionality (MVP)** (12–15 Nov 2026) on the [SSS board](https://holyfamily-team-b9c5ga15.atlassian.net/jira/software/projects/SSS/boards/36/backlog), with the sprint goal above. All four stories are **Done**.

The branch names and commit messages in this repo use the working keys **SSS-1 to SSS-4**, which were assigned before the backlog was rebuilt in Jira. The table below maps each one to its Jira story. Each Jira story also has a comment linking to the commits that implemented it.

| Repo key | Jira story | Branches | Pull requests |
|---|---|---|---|
| SSS-1 | [SSS-68](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-68) Create an account | `feature/SSS-1-SSS-2-authentication`, `feature/SSS-1-SSS-2-auth-ui` | [01](docs/pull-requests/01-SSS-1-SSS-2-authentication.md), [04](docs/pull-requests/04-SSS-1-SSS-2-auth-ui.md) |
| SSS-2 | [SSS-69](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-69) Log in and stay logged in | `feature/SSS-1-SSS-2-authentication`, `feature/SSS-1-SSS-2-auth-ui` | [01](docs/pull-requests/01-SSS-1-SSS-2-authentication.md), [04](docs/pull-requests/04-SSS-1-SSS-2-auth-ui.md) |
| SSS-3 | [SSS-70](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-70) Manage courses | `feature/SSS-3-course-management`, `feature/SSS-3-SSS-4-courses-tasks-ui` | [02](docs/pull-requests/02-SSS-3-course-management.md), [05](docs/pull-requests/05-SSS-3-SSS-4-courses-tasks-ui.md) |
| SSS-4 | [SSS-71](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-71) Manage tasks | `feature/SSS-4-task-management`, `feature/SSS-3-SSS-4-courses-tasks-ui` | [03](docs/pull-requests/03-SSS-4-task-management.md), [05](docs/pull-requests/05-SSS-3-SSS-4-courses-tasks-ui.md) |

From Sprint 2 on, branches and commits use the Jira keys directly (for example `feature/SSS-72-study-plan`), so the Jira development panel links them automatically once the GitHub for Jira app is connected.

## Screenshots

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

**Mobile (375 px)**

![Mobile](docs/screenshots/mobile.png)

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 18, Vite, React Router, Axios, plain CSS design system |
| Backend | Node.js 20+, Express 4, express-validator, Helmet, express-rate-limit |
| Database | MongoDB Atlas + Mongoose 8 |
| Auth | JSON Web Tokens (7-day expiry), bcrypt password hashing |
| Testing | Jest + Supertest (API), Vitest + React Testing Library (UI) |
| Deployment | Vercel (frontend), Render (API), GitHub Actions CI |

## Architecture & design patterns

![Architecture](docs/architecture-diagram.png)

The React single-page app talks to a stateless REST API over HTTPS. The API is organized in strict layers, and each layer only talks to the one below it:

```
HTTP request
  → routes/        URL + middleware chain (auth, validation)
  → controllers/   translate HTTP ↔ service calls          (MVC "C")
  → services/      business rules: ownership, sorting, cascades
  → repositories/  data access behind a storage-agnostic interface
  → models/        Mongoose schemas → MongoDB Atlas          (MVC "M")
```

Design patterns used, each documented in code comments:

| Pattern | Where | Why |
|---|---|---|
| **MVC (layered)** | `routes → controllers → services → models` | Keeps business rules separate from HTTP and the database |
| **Repository** | `server/src/repositories/` | Services don't depend on Mongoose, and tests swap in an in-memory store |
| **Dependency injection / composition root** | `server/src/container.js`, `createApp()` | All wiring happens in one place, so every layer can be tested on its own |
| **Factory** | `AppError.notFound()`, `AppError.conflict()`, … | Consistent HTTP status codes and messages |
| **Observer (pub/sub)** | `server/src/utils/EventBus.js` | Deleting a course publishes `course.deleted`, and the task service soft-deletes that course's tasks without the two modules importing each other |
| **Chain of Responsibility** | Express middleware (`authenticate → validate → controller → errorHandler`) | Each step can stop the request early |
| **Provider / Context** | `AuthContext`, `ToastContext` | Global auth state and notifications for the React tree |
| **Custom hooks as data layer** | `useCourses`, `useTasks` | Pages never call the API directly |

Full details: **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** · API reference: **[docs/API.md](docs/API.md)**

## Project structure

```
studysync-scheduler/
├── client/                    React SPA (Vite) → Vercel
│   ├── src/
│   │   ├── api/               Axios instance + endpoint modules
│   │   ├── components/        ui/ (Button, Field, Modal…) and layout/ (shell, route guards)
│   │   ├── context/           AuthContext, ToastContext
│   │   ├── features/          courses/ and tasks/ components
│   │   ├── hooks/             useCourses, useTasks
│   │   ├── pages/             Landing, Login, Register, Dashboard, Courses, Tasks
│   │   ├── styles/            design tokens + page styles
│   │   └── utils/             validation, dates, task stats (+ tests)
│   └── vercel.json            SPA rewrites
├── server/                    Express REST API → Render
│   ├── src/
│   │   ├── config/            env + database connection
│   │   ├── constants/         shared enums
│   │   ├── controllers/       HTTP adapters
│   │   ├── middleware/        authenticate, validate, errorHandler
│   │   ├── models/            User, Course, Task (Mongoose)
│   │   ├── repositories/      Mongoose + in-memory implementations
│   │   ├── routes/            /api/auth, /api/courses, /api/tasks
│   │   ├── services/          auth, token, course, task business logic
│   │   ├── utils/             AppError, EventBus, asyncHandler
│   │   ├── validators/        express-validator rule sets
│   │   ├── app.js             app factory (no DB needed)
│   │   ├── container.js       composition root
│   │   ├── server.js          production entry point
│   │   └── demoServer.js      in-memory demo entry point
│   └── tests/                 unit/ and api/ (Jest + Supertest)
├── docs/                      architecture, API, deployment, workflow, screenshots
├── .github/                   CI workflow + pull request template
└── render.yaml                Render blueprint for the API
```

## Getting started

### Prerequisites

- **Node.js 20 or newer** (`node -v`)
- **Git**
- A free **[MongoDB Atlas](https://www.mongodb.com/atlas)** cluster. You can skip this at first; see the demo mode below.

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

Leave `VITE_API_URL` empty in `client/.env` for local development. Vite proxies `/api` to `localhost:5000`.

### 3. Run it

Use two terminals:

```bash
npm run dev:server     # API on http://localhost:5000 (needs MONGODB_URI)
npm run dev:client     # web app on http://localhost:5173
```

**No database yet?** Start the API in demo mode. It runs the real API with in-memory storage, and data is cleared when it stops:

```bash
npm run dev:memory --prefix server
```

### Scripts

| Where | Command | What it does |
|---|---|---|
| root | `npm run install:all` | Install both apps |
| root | `npm test` | Run server and client test suites |
| root | `npm run lint` | ESLint both apps |
| server | `npm run dev` / `npm start` | API with nodemon / production start |
| server | `npm run dev:memory` | API with in-memory storage |
| server | `npm run test:coverage` | Jest with a coverage report |
| client | `npm run dev` / `npm run build` / `npm run preview` | Vite dev server / production build / preview the build |

## Usage

1. **Create an account** on `/register` (name, email, password of 8+ characters).
2. **Add your courses.** The dashboard walks you through it the first time. Pick a color and enter the credit hours.
3. **Add tasks** from the dashboard or the Tasks page: title, course, type (assignment, exam, project, reading), due date, estimated hours and priority.
4. **Work the list.** Tasks are grouped as *Overdue*, *Next 7 days* and *Later*. Tick the checkbox when a task is done, and filter by course or by *To do / Done / All*.
5. **Check the dashboard** for the 7-day deadline strip and how far along each course is.
6. **Log out** from the sidebar. Otherwise you stay signed in for 7 days.

API example:

```bash
# Register
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"name":"Sam","email":"sam@school.edu","password":"studysync2026"}'

# Use the returned token
curl http://localhost:5000/api/tasks?status=open -H "Authorization: Bearer <token>"
```

## Testing

**86 automated tests, all passing.**

| Suite | Tool | Tests | What's covered |
|---|---|---|---|
| API (`server/tests/api`) | Jest + Supertest | 35 | Every endpoint: success cases, validation (422), auth (401), ownership (404), duplicates (409), malformed JSON, cascade delete |
| Server unit (`server/tests/unit`) | Jest | 21 | Auth service (bcrypt, generic errors), token service, task ordering, mass-assignment protection, EventBus, repository helpers |
| Client (`client/src`) | Vitest + RTL | 30 | Form validation, date/urgency logic, API error handling, login flow, task row behavior |

**Approach.** The API tests use the real Express app, middleware and services. Only the storage is swapped: `createApp()` receives in-memory repositories (the Repository pattern), so the suite runs in about 2 seconds with no database. Both success and failure paths are tested for every story.

**Coverage (server):** 93% statements and 95% lines overall. Auth, course, task and token services are each 85–100% covered, above the 70% target in NFR-6.

```bash
npm test                                  # everything
npm run test:coverage --prefix server     # with a coverage table
```

The full user journey was also checked end to end in a real browser against the running API: register → add courses → add, complete, filter, edit and delete tasks → delete a course (its tasks go with it) → log out → wrong password → log in → reload keeps the session → mobile layout.

CI runs lint, tests and a production build on every push and pull request (`.github/workflows/ci.yml`).

## Deployment

The API runs on **Render** and the frontend on **Vercel**. Both deploy automatically on every push to `main`.

Quick version (step-by-step guide in **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**):

1. **MongoDB Atlas:** create a free cluster and a database user, allow network access from `0.0.0.0/0`, and copy the connection string.
2. **Render:** New → Blueprint → select this repo (it reads `render.yaml`). Set `MONGODB_URI` and `CLIENT_ORIGIN`. `JWT_SECRET` is generated for you.
3. **Vercel:** import the repo, set **Root Directory = `client`**, and add `VITE_API_URL=https://<render-service>.onrender.com`.
4. Put the Vercel URL into Render's `CLIENT_ORIGIN` and redeploy.
5. Run the verification checklist in the deployment guide, then paste both URLs at the top of this README.

## Git workflow

- `main` always holds deployable code. Every change arrives through a **feature branch** named after its Jira story (`feature/SSS-3-course-management`) and is merged with a merge commit, so each story shows up as one unit in the history.
- Commits follow **Conventional Commits** (`feat(tasks): …`, `fix(data): …`, `docs: …`). The subject says *what* changed and the body says *why*.
- Pull requests use the template in `.github/pull_request_template.md`, and CI must pass before merging.

See **[docs/GIT_WORKFLOW.md](docs/GIT_WORKFLOW.md)** for the branch history and pull request descriptions.

```bash
git log --graph --oneline --all     # view the story-by-story history
```

## Troubleshooting

| Problem | Fix |
|---|---|
| `Missing required environment variables: MONGODB_URI, JWT_SECRET` | Create `server/.env` from `.env.example` and fill both in, or use `npm run dev:memory`. |
| `MongooseServerSelectionError` / connection timeout | In Atlas → Network Access, allow your IP (or `0.0.0.0/0` for Render). Check the username and password in the URI, and URL-encode special characters like `@` → `%40`. |
| Browser console shows a **CORS** error | `CLIENT_ORIGIN` on the API must exactly match the frontend URL: same protocol, no trailing slash. |
| "Cannot reach the server" in the app | Start the API (`npm run dev:server`). In production, check that `VITE_API_URL` is set in Vercel and then redeploy, because Vite bakes env vars in at build time. |
| First request after a while is slow / "server may be waking up" | Render's free tier sleeps after 15 min idle. The first request takes about 30–50 s. Open `/api/health` before a demo. |
| Refreshing `/dashboard` on Vercel gives 404 | Make sure `client/vercel.json` is deployed and that Vercel's root directory is `client`. |
| Logged out unexpectedly | The token expired (7 days) or `JWT_SECRET` changed on the server. Log in again. |
| `Port 5000 already in use` (macOS) | AirPlay Receiver uses port 5000. Set `PORT=5050` in `server/.env` and update the proxy target in `client/vite.config.js`. |
| Tests fail after pulling | Run `npm run install:all` again to pick up new dependencies. |

## Known limitations

- **Not built yet (Sprint 2–3):** auto-generated study plan, weekly calendar, Google Calendar sync, focus timer, email reminders, progress charts. The sidebar says what is coming next.
- **Logout is client-side.** The token is discarded in the browser. A stolen token stays valid until it expires (7 days), since there is no server-side revocation list yet.
- **The token is stored in `localStorage`.** That's simple and works across devices. An httpOnly cookie would be stronger against XSS and is planned for the Sprint 3 security review.
- **No password reset or email verification** yet.
- **Soft-deleted items can't be restored from the UI.** They are kept in the database for recovery by an admin.
- **Render free-tier cold starts** make the first request after idle slow.
- Course names are sorted alphabetically with the database's default (case-sensitive) collation.

## Roadmap

- **Sprint 2:** scheduling engine (SSS-5), weekly calendar with drag-to-reschedule (SSS-6), Google Calendar sync (SSS-7), Pomodoro focus timer (SSS-8)
- **Sprint 3:** email reminders (SSS-9), progress charts (SSS-10), Lighthouse/accessibility audits, security review, classmate pilot
- **Later / capstone:** Canvas/Blackboard import, smarter time estimates from logged sessions, study groups, React Native app, TypeScript, Playwright end-to-end tests

---

© 2026 Shamseldin Adam. Built for the Application Development final project at Holy Family University.
