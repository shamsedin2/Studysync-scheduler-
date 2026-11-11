# Architecture — StudySync Scheduler (Sprint 1)

This document explains how the code is organized, which design patterns are used and why, and the technical decisions made in Sprint 1.

![System architecture](architecture-diagram.png)

## 1. System overview

| Part | Hosting | Responsibility |
|---|---|---|
| React SPA (`client/`) | Vercel CDN | Every screen: landing, auth, dashboard, courses, tasks. Holds the session token. |
| Express REST API (`server/`) | Render | Validation, authentication, business rules, data access |
| MongoDB Atlas | Atlas cloud | Persistent storage: `users`, `courses`, `tasks` (Sprint 1) |

The API is **stateless**: identity comes from the JWT on each request, so more Render instances can be added without code changes (NFR-4).

## 2. Backend layers

```
                ┌─────────────────────────────────────────────┐
  HTTP  ──────► │ routes/        URL → middleware chain       │
                │   authenticate → validators → validate      │
                ├─────────────────────────────────────────────┤
                │ controllers/   req/res ↔ service calls      │  no business rules
                ├─────────────────────────────────────────────┤
                │ services/      business rules               │  no HTTP, no Mongoose
                │   ownership, sorting, duplicates, cascades  │
                ├─────────────────────────────────────────────┤
                │ repositories/  storage-agnostic interface   │
                │   MongooseRepository | InMemoryRepository   │
                ├─────────────────────────────────────────────┤
                │ models/        Mongoose schemas + indexes   │
                └─────────────────────────────────────────────┘
                                   │
                              MongoDB Atlas
```

**Rule:** each layer only calls the layer directly beneath it. Controllers never touch Mongoose, and services never touch `req`/`res`.

### Request lifecycle (example: `PATCH /api/tasks/:id/complete`)

1. `helmet`, `cors` and `express.json` run for every request.
2. `authenticate` checks the `Authorization: Bearer` JWT and sets `req.user.id`, or returns **401**.
3. `completeTaskRules` and `validate` check that `:id` is an ObjectId and `completed` is a boolean, or return **422** with field messages.
4. `taskController.setCompleted` calls `taskService.setCompleted(userId, id, completed)`.
5. The service loads the task **scoped to `userId`**. Someone else's task looks like it doesn't exist (**404**). Otherwise it updates `completed` and `completedAt` through the repository.
6. The controller responds `200 { task }`. Any thrown `AppError` flows to `errorHandler`, which formats `{ error: { message, details? } }`.

## 3. Design patterns

### Repository pattern: `server/src/repositories/`

Services depend on a small interface: `create`, `findById`, `findOne`, `findMany`, `updateOne`, `updateMany`, `count`.

- `MongooseRepository` wraps a Mongoose model. It turns documents into plain objects (`_id` → `id`, ObjectIds → strings) and turns an invalid id into "no match", so a malformed id gives a clean 404 instead of a CastError.
- `InMemoryRepository` implements the same interface over an array, including MongoDB-style `null` matching and unique-field checks.

**Why:** the business logic stays independent of the database, and the 35 API tests run against the real app in about 2 seconds without MongoDB. It also powers `npm run dev:memory`.

### Dependency injection and composition root: `server/src/container.js`, `server/src/app.js`

`createApp({ config, repositories })` builds the app. `buildContainer` wires repositories → services → controllers in one place. Every module is a factory function (`createTaskService({ taskRepository, courseRepository, eventBus })`) that receives its collaborators instead of importing them.

**Why:** swapping implementations (production vs tests) needs no code change, and each unit can be tested on its own.

### Observer (publish/subscribe): `server/src/utils/EventBus.js`

`courseService.remove()` publishes `course.deleted`. `taskService` subscribes and soft-deletes that course's tasks. `publish` awaits every subscriber, so the HTTP response is sent only after the cascade has finished.

**Why:** the course module doesn't need to know about tasks. In Sprint 2 and 3 the Google Calendar sync and reminder job can subscribe to the same events (for example `task.updated`) without changing the task code.

### Factory: `server/src/utils/AppError.js`

`AppError.notFound('Course')`, `AppError.conflict(...)`, `AppError.validation(details)` and others create errors with the right status code. The central `errorHandler` turns them into a uniform JSON shape. Unexpected errors are logged and replaced with a generic message, so internals never leak.

### MVC and Chain of Responsibility (Express middleware)

Models (`models/`), controllers (`controllers/`) and the React "view" are separate. Each route is a chain (`authenticate → rules → validate → controller`) in which any link can end the request.

### Frontend patterns

| Pattern | Where | Purpose |
|---|---|---|
| Provider / Context | `context/AuthContext.jsx`, `context/ToastContext.jsx` | App-wide session state and notifications |
| Custom hooks as data layer | `hooks/useCourses.js`, `hooks/useTasks.js` | Pages call `createTask()`; hooks talk to the API and keep state sorted and filtered |
| API gateway module | `api/client.js` | One Axios instance: attaches the JWT, normalizes errors into `ApiError`, logs out on 401 |
| Route guards | `components/layout/RouteGuards.jsx` | `ProtectedRoute` and `PublicOnlyRoute` |
| Feature folders | `features/courses`, `features/tasks` | Components grouped by domain, not by type |

## 4. Data model

| Collection | Fields | Indexes |
|---|---|---|
| `users` | `name`, `email` (unique, lowercase), `passwordHash`, `availableHoursPerDay`, `remindersEnabled`, `googleTokens`, timestamps | `email` unique |
| `courses` | `userId`, `name`, `color` (#hex), `creditHours` (0–12), `deletedAt`, timestamps | `{ userId, deletedAt }` |
| `tasks` | `userId`, `courseId`, `title`, `type` (assignment/exam/project/reading), `dueDate`, `priority` (low/medium/high), `estimatedHours` (0.5–200), `notes`, `completed`, `completedAt`, `deletedAt`, timestamps | `{ userId, dueDate }`, `{ userId, courseId }` |

The fields for later sprints (`availableHoursPerDay`, `remindersEnabled`, `googleTokens`) already exist, so Sprint 2 won't need a migration. `studySessions` and `reminders` arrive in Sprints 2 and 3.

**Soft delete:** deleting a course or task sets `deletedAt`, and every query filters on `deletedAt: null`. This follows the "Data loss" mitigation in the risk analysis.

## 5. Security (NFR-2)

| Concern | Implementation |
|---|---|
| Password storage | bcrypt (10 rounds), never returned by the API (`toPublicUser` strips it) |
| User enumeration | Same "Invalid email or password" message for both failure cases, and a bcrypt compare runs even when the email doesn't exist, so timing is constant |
| Brute force | `express-rate-limit`: 30 auth requests per 15 minutes per IP |
| Authorization | Every course and task query is scoped by `userId`. Other users' records return 404, so the API never reveals that they exist |
| Mass assignment | Services copy only allow-listed fields (`EDITABLE_FIELDS`). `userId` and `completed` can't be set through create/edit |
| Input validation | express-validator on every body, param and query, and Mongoose schema validation as a second layer |
| Headers / CORS | Helmet defaults. CORS only allows origins listed in `CLIENT_ORIGIN` |
| Secrets | Only from environment variables. `.env` is git-ignored, and the server refuses to start without `JWT_SECRET` and `MONGODB_URI` |
| Payload size | JSON bodies capped at 100 KB |

## 6. Frontend design system

The look is a planner notebook: ink-indigo navigation, a faint graph-paper background and highlighter-yellow focus states. Each course's color is used as a binder-tab spine on its tasks and cards, so you can recognize a course anywhere in the app. Tokens live in `client/src/styles/global.css`.

Accessibility (NFR-3): labelled inputs with `aria-invalid` and `aria-describedby` errors, focus-trapped modals that return focus, a skip link, a visible focus ring, an `aria-live` region for toasts, WCAG AA text contrast, `prefers-reduced-motion` support, and a responsive layout down to 360 px.

Fonts are self-hosted through `@fontsource`, so there is no third-party request (NFR-1).

## 7. Key decisions

| Decision | Alternatives | Reason |
|---|---|---|
| JavaScript everywhere (React + Express) | Separate backend language | Builds on App Dev I/II and uses one language across the stack |
| Repository layer over Mongoose | Calling models from services | Fast, DB-free tests, and the domain stays decoupled |
| Factory functions + DI | Classes with singletons | Easy to inject fakes, no hidden global state |
| JWT in `localStorage`, 7-day expiry | Cookie session | Stateless API that is simple to deploy on two domains (Vercel + Render). Moving to httpOnly cookies is on the list for the Sprint 3 security review |
| Soft delete | Hard delete | Recoverable data (risk analysis) |
| Server-side sorting and filtering by due date | Client-only | Uses the `{ userId, dueDate }` index and keeps behavior in one place. The client sorts the same way to apply optimistic updates |
| `bcryptjs` | native `bcrypt` | Same algorithm and hash format, with no native build step on Render |
