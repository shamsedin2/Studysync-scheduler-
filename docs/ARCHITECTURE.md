# Architecture — StudySync Scheduler

How the code is organized, which design patterns it uses and why, and the technical decisions behind it. Updated for the Sprint 3 release.

![System architecture](architecture-diagram.png)

*Diagram source: [`diagrams/architecture.dot`](diagrams/architecture.dot). Regenerate with `dot -Tpng -Gdpi=130 docs/diagrams/architecture.dot -o docs/architecture-diagram.png`.*

## 1. System overview

| Part | Hosting | Responsibility |
|---|---|---|
| React SPA (`client/`) | Vercel CDN | Every screen: landing, auth, dashboard, courses, tasks, calendar, focus timer, progress. Holds the session token. Runs the focus timer. |
| Express REST API (`server/`) | Render | Validation, authentication, business rules, the scheduling engine, statistics, data access |
| MongoDB Atlas | Atlas cloud | `users`, `courses`, `tasks`, `studySessions` |
| GitHub Actions | GitHub | Lint, test and build every change; deploy `main` only when everything passes; uptime monitoring |

The API is **stateless**: identity comes from the JWT on each request, and the study plan is computed on demand rather than stored. More Render instances can be added without code changes (NFR-4).

## 2. Backend layers

```
                ┌─────────────────────────────────────────────┐
  HTTP  ──────► │ middleware     helmet · cors · requestId    │
                │                logging · express.json       │
                ├─────────────────────────────────────────────┤
                │ routes/        URL → middleware chain       │
                │   authenticate → validators → validate      │
                ├─────────────────────────────────────────────┤
                │ controllers/   req/res ↔ service calls      │  no business rules
                ├─────────────────────────────────────────────┤
                │ services/      business rules               │  no HTTP, no Mongoose
                │   ownership, sorting, cascades, planning,   │
                │   statistics                                │
                │   └─ scheduling/  planner + strategies      │  pure functions
                ├─────────────────────────────────────────────┤
                │ repositories/  storage-agnostic interface   │
                │   MongooseRepository | InMemoryRepository   │
                ├─────────────────────────────────────────────┤
                │ models/        Mongoose schemas + indexes   │
                └─────────────────────────────────────────────┘
                                   │
                              MongoDB Atlas
```

**Rule:** each layer only calls the layer directly beneath it. Controllers never touch Mongoose, and services never touch `req`/`res`. The scheduling engine (`services/scheduling/`) and the statistics function (`computeStats`) are pure. They take plain data in and return plain data out, so they can be tested exhaustively without HTTP or a database.

### Request lifecycle (example: `GET /api/plan?today=2026-11-16&tzOffset=300`)

1. `helmet`, `cors`, `requestId` (sets `X-Request-Id`) and `express.json` run for every request. In production, `morgan` logs one line per request.
2. `authenticate` checks the `Authorization: Bearer` JWT and sets `req.user.id`, or returns **401**.
3. `planRules` + `validate` check that `today` is a real `YYYY-MM-DD` date, `tzOffset` is in range, and `days` and `strategy` are allowed. Otherwise they return **422** with a message per field.
4. `planController.get` calls `planService.getPlan(userId, { today, tzOffset, days, strategy })`.
5. The service loads the user (hours per day and saved strategy), their open tasks and their focus sessions **scoped to `userId`**. It then calls the pure `generatePlan(...)`.
6. The planner looks up the chosen **Strategy** object and allocates half-hour units day by day. It returns `{ days, warnings, totals }`.
7. The controller responds `200 { plan }`. Any thrown `AppError` flows to `errorHandler`, which returns `{ error: { message, details? } }`. Unexpected errors are logged with the request id, and the client gets a generic message plus `requestId`.

## 3. Design patterns

The assignment asks for at least two design patterns with a justification. StudySync uses several. The table lists them, and the sections after it explain the six main ones: **Strategy**, **State**, **Repository**, **Observer**, **Dependency Injection** and **Factory**.

| Pattern | Where | Problem it solves |
|---|---|---|
| **Strategy** | `server/src/services/scheduling/strategies.js` | Interchangeable planning approaches without branching in the scheduler |
| **State** | `client/src/features/focus/timerMachine.js` | Timer behavior that depends on its state, with impossible transitions ruled out |
| **Repository** | `server/src/repositories/` | Business logic independent of MongoDB, and fast tests that need no database |
| **Observer** | `server/src/utils/EventBus.js` | Cascading course deletes without coupling modules |
| **Dependency Injection / Composition Root** | `server/src/container.js`, `createApp()` | Wiring in one place, so every unit can be tested on its own |
| **Factory** | `server/src/utils/AppError.js` | Consistent HTTP errors |
| MVC + Chain of Responsibility | routes → controllers → services; Express middleware | Separation of concerns, and any step can stop a request early |
| Provider / Context, custom hooks | `AuthContext`, `useTasks`, `usePlan`, `useSessions` | Shared state, and pages that never call the API directly |

### 3.1 Strategy: study-plan algorithms (SSS-5)

**Problem.** Students plan differently. Some want to finish whatever is due first, some want the important work first, and some want a little of everything each day. A scheduler full of `if (strategy === 'balanced') … else if …` would mix the core allocation algorithm with every variant, and each new option would mean editing (and re-testing) the algorithm.

**Solution.** Each approach is an object with the same small interface:

```js
// server/src/services/scheduling/strategies.js
const balanced = {
  id: 'balanced',
  order: chain(byDueDate, byPriority, byTitle),          // who gets today's hours first
  dailyCapUnits: (task, daysLeft) =>                     // most a task may take today
    Math.ceil(task.remainingUnits / Math.max(1, daysLeft)),
};
```

`generatePlan()` in `planner.js` is written once against `order` and `dailyCapUnits`:

```js
const strategy = getStrategy(strategyId);
candidates.sort(compare);                                  // uses strategy.order
const units = Math.min(task.remainingUnits, strategy.dailyCapUnits(task, daysLeft), capacityLeft);
```

**Why this pattern.** The scheduler is closed for modification and open for extension. A new strategy, such as "hardest first", is one new object registered in `STRATEGIES`. The validator, the `User.planStrategy` enum and the `/api/plan/strategies` endpoint all read from that registry, so nothing else changes. Each strategy can also be tested in isolation: `tests/unit/planner.test.js` shows deadline-first and priority-first choosing different tasks for the same day, and balanced spreading a 6-hour project over 3 days while deadline-first front-loads it.

**Trade-off considered.** Plain functions would have worked, but grouping `order`, `dailyCapUnits`, `label` and `description` in one object keeps everything about a strategy in one place, including the copy shown in the UI.

### 3.2 State: the focus timer (SSS-8)

**Problem.** A Pomodoro timer has states (idle, running, paused) and phases (focus, short break, long break). What each button does depends on both: *Pause* means nothing while idle, *Skip* is only allowed during breaks, and finishing a focus period must log exactly once. Handling this with booleans like `isRunning` and `isPaused` in click handlers tends to produce impossible states, such as running and paused at once.

**Solution.** `timerMachine.js` defines a transition table keyed by state. An event that is not in the current state's table is ignored:

```js
const TRANSITIONS = {
  idle:    { START, SKIP, SET_SETTINGS },
  running: { PAUSE, TICK, COMPLETE, SKIP, STOP, RESET },
  paused:  { RESUME, STOP, RESET },
};
export function timerReducer(state, event) {
  const handler = TRANSITIONS[state.status][event.type];
  return handler ? handler(state, event) : state;
}
```

The React page just calls `dispatch({ type: 'PAUSE', now })`. When a focus period ends, the machine sets `finished: { minutes }`, and the page logs that session to the API once.

**Why this pattern.** All the rules live in one table that can be read and tested. The 14 unit tests cover every transition, including "illegal events are ignored". It is also a pure reducer, so time is passed in (`now`). The timer counts down from an absolute `endsAt` timestamp instead of counting ticks, which keeps it accurate when the browser throttles timers in a background tab.

### 3.3 Repository: `server/src/repositories/`

Services depend on a small interface: `create`, `findById`, `findOne`, `findMany`, `updateOne`, `updateMany`, `count`.

- `MongooseRepository` wraps a Mongoose model. It turns documents into plain objects (`_id` → `id`, ObjectIds → strings) and treats an invalid id as "no match", so a malformed id gives a clean 404 instead of a `CastError`.
- `InMemoryRepository` implements the same interface over an array, including MongoDB-style `null` matching and unique-field checks.

**Why.** The business logic does not depend on the database. All 118 server tests run against the real app, middleware and services in about 3 seconds without MongoDB. The same in-memory store powers `npm run dev:memory`. Adding `StudySession` in Sprint 3 took one line per implementation and no service changes.

### 3.4 Observer (publish/subscribe): `server/src/utils/EventBus.js`

`courseService.remove()` publishes `course.deleted`, and `taskService` subscribes to it and soft-deletes that course's tasks. `publish` awaits every subscriber, so the HTTP response is only sent after the cascade has finished.

**Why.** The course module does not import or know about tasks. Future features such as Google Calendar sync and email reminders can subscribe to the same events without changing existing modules.

### 3.5 Dependency injection and the composition root: `container.js`, `app.js`

`createApp({ config, repositories, healthCheck })` builds the app. `buildContainer` wires repositories → services → controllers in one place. Every module is a factory function that receives its collaborators, for example `createPlanService({ taskRepository, userRepository, sessionRepository })`.

**Why.** Swapping implementations needs no code change: production passes Mongoose repositories and a MongoDB health check, while the tests pass in-memory repositories. `planService` treats `sessionRepository` as optional, which let the plan ship and be tested before focus sessions existed.

### 3.6 Factory: `server/src/utils/AppError.js`

`AppError.notFound('Course')`, `AppError.conflict(...)`, `AppError.validation(details)` and the other factory methods create errors with the right status code. The central `errorHandler` turns them into one JSON shape, so internals never leak.

### Frontend patterns

| Pattern | Where | Purpose |
|---|---|---|
| State (machine) | `features/focus/timerMachine.js` | Focus timer (see 3.2) |
| Provider / Context | `context/AuthContext.jsx`, `context/ToastContext.jsx` | App-wide session state (including plan settings) and notifications. Session states: `checking` → `authenticated` / `anonymous` / `unreachable` (server down: the token is kept, only a 401 logs out) |
| Custom hooks as data layer | `useCourses`, `useTasks`, `usePlan`, `useSessions` | Pages call `createTask()` or `logSession()`; hooks talk to the API and keep state in sync |
| API gateway module | `api/client.js` | One Axios instance: attaches the JWT, turns failures into `ApiError` (with the server's request id), logs out on 401 |
| Error boundary | `components/layout/ErrorBoundary.jsx` | A rendering bug shows a recovery screen instead of a blank page |
| Route guards | `components/layout/RouteGuards.jsx` | `ProtectedRoute` and `PublicOnlyRoute` |
| Pure view-model helpers | `utils/calendar.js`, `features/progress/chartScale.js` | Calendar and chart logic tested without React |

## 4. The scheduling engine (SSS-5)

`generatePlan()` turns open tasks into daily study blocks.

1. **Prepare each task.** Remaining work = estimated hours − focus minutes already logged on it, rounded **up** to a half hour. The last study day is the day before the deadline, or the due day itself if the task is due at 12:00 PM or later (an essay due 11:59 PM can be worked on that day; a 9 AM exam cannot). A task with no study day left is marked *behind*.
2. **Allocate day by day** from the student's *today* for `days` days. Each day has `availableHoursPerDay` of capacity. Candidates are tasks with hours left whose last study day hasn't passed. *Behind* tasks always go first, then the strategy's `order`. Each candidate gets `min(hours left, strategy cap, capacity left)`.
3. **Warn.** Overdue tasks, and tasks whose deadline falls within the window but still have hours left after it, come back as `warnings` with a shortfall in hours.

All the arithmetic is done in integer half-hour units, which avoids floating-point drift (`0.1 + 0.2 ≠ 0.3`).

**Time zones.** "Today" and "which day is this due" depend on where the student is. The client sends `today` (local `YYYY-MM-DD`) and `tzOffset` (`Date#getTimezoneOffset()`), and `utils/dayKeys.js` does all day arithmetic on UTC-midnight day keys. This keeps it independent of the server's time zone and immune to daylight-saving shifts.

## 5. Data model

| Collection | Fields | Indexes |
|---|---|---|
| `users` | `name`, `email` (unique, lowercase), `passwordHash`, `availableHoursPerDay` (1–16), `planStrategy` (balanced/deadline/priority), `remindersEnabled`, `googleTokens`, timestamps | `email` unique |
| `courses` | `userId`, `name`, `color` (#hex), `creditHours` (0–12), `deletedAt`, timestamps | `{ userId, deletedAt }` |
| `tasks` | `userId`, `courseId`, `title`, `type`, `dueDate`, `priority`, `estimatedHours` (0.5–200), `notes`, `completed`, `completedAt`, `deletedAt`, timestamps | `{ userId, dueDate }`, `{ userId, courseId }` |
| `studySessions` | `userId`, `taskId` (nullable), `courseId` (copied from the task), `startedAt`, `minutes` (1–240), timestamps | `{ userId, startedAt: -1 }` |

**Soft delete:** deleting a course or task sets `deletedAt`, and every query filters on `deletedAt: null`. Study sessions on a deleted task are kept, so a student's focus history doesn't disappear.

## 6. Security (NFR-2)

| Concern | Implementation |
|---|---|
| Password storage | bcrypt (10 rounds), never returned by the API (`toPublicUser` strips it) |
| User enumeration | One "Invalid email or password" message for both failure cases, and constant-time comparison even when the email doesn't exist |
| Brute force | `express-rate-limit`: 30 auth requests per 15 minutes per IP |
| Authorization | Every query is scoped by `userId`. Other users' records return 404 (or 422 when referenced, e.g. logging time on someone else's task) |
| Mass assignment | Services copy only allow-listed fields (`EDITABLE_FIELDS`, `PROFILE_FIELDS`). `PATCH /api/auth/me` cannot change email or password hash |
| Input validation | express-validator on every body, param and query, with Mongoose schema validation as a second layer |
| Error leakage | Unexpected errors return a generic message and a request id. The details only go to the server log |
| Headers / CORS | Helmet defaults. CORS only allows the origins in `CLIENT_ORIGIN` |
| Secrets | Environment variables only (`.env` is git-ignored). CI/CD secrets are stored as GitHub encrypted secrets |

## 7. Observability

| Signal | Where |
|---|---|
| Request log | Production: `2026-11-16T21:04:11Z 3f9a1c2b GET /api/plan?… 200 14.2 ms` (health checks excluded) |
| Error log | `[3f9a1c2b] Unexpected error on GET /api/plan: <stack>` |
| Request id | `X-Request-Id` header on every response, and `requestId` in 500 bodies. The UI shows "(ref 3f9a1c2b)" |
| Health | `GET /api/health` returns version, commit, uptime and `checks.database`. **503** when MongoDB is down |
| Uptime | `.github/workflows/uptime.yml` checks health and the web app every 30 minutes, and GitHub emails on failure |
| Deploy verification | The CI/CD smoke test waits until `/api/health` reports the commit it just deployed |

How to use these when something breaks is covered in [DEBUGGING.md](DEBUGGING.md).

## 8. Architectural decisions

| # | Decision | Alternatives | Reason |
|---|---|---|---|
| 1 | JavaScript everywhere (React + Express) | Separate backend language | One language across the stack, building on App Dev I/II |
| 2 | Repository layer over Mongoose | Calling models from services | Fast, database-free tests and a decoupled domain |
| 3 | Factory functions + DI | Classes with singletons | Easy to inject fakes, and no hidden global state |
| 4 | JWT in `localStorage`, 7-day expiry | Cookie session | Stateless API across two domains (Vercel + Render). httpOnly cookies remain on the roadmap |
| 5 | Soft delete | Hard delete | Recoverable data (risk analysis) |
| 6 | **Compute the study plan on request** | Store a generated plan and regenerate on changes | No stale plan: any change to tasks, sessions or settings shows up immediately. Planning 50 tasks over 60 days takes about 0.6 ms (measured locally), so caching isn't worth the invalidation complexity |
| 7 | **Strategy objects for planning** | `switch` on a strategy name | See 3.1: extensible, and each strategy is testable on its own |
| 8 | **Half-hour planning units** | Minutes or floating-point hours | Realistic study blocks, and exact integer arithmetic |
| 9 | **Client sends `today` + `tzOffset`** | Server time zone, or storing a time zone per user | Correct "today" for the student wherever they are, with no account setting to keep updated |
| 10 | **Timer runs in the browser; only finished sessions are sent** | Server-side timer | Works offline mid-session, needs no websocket, and the API stays stateless |
| 11 | **Hand-built SVG chart** | Chart.js / Recharts | One small chart doesn't justify about 100 KB of dependencies (NFR-1). It also gives full control over accessibility (keyboard tooltips, table view) |
| 12 | **Deploy only from GitHub Actions** | Render/Vercel auto-deploy on push | Production only ever receives a commit that passed lint, all tests and a build. See [CI_CD.md](CI_CD.md) |
| 13 | `bcryptjs` | native `bcrypt` | Same algorithm and hash format, with no native build step on Render |
