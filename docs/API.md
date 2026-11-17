# API reference

Base URL: `http://localhost:5000/api` locally, or `https://<render-service>.onrender.com/api` in production.

- Requests and responses use JSON.
- Protected routes need `Authorization: Bearer <token>`.
- Every response has an `X-Request-Id` header.
- Errors always look like this:

```json
{ "error": { "message": "Please fix the highlighted fields.", "details": { "title": "Title is required" } } }
```

Unexpected server errors (500) hide internals and include the request id, which matches a line in the server log ([DEBUGGING.md](DEBUGGING.md)):

```json
{ "error": { "message": "Something went wrong. Please try again.", "requestId": "3f9a1c2b" } }
```

**Day-based endpoints** (`/plan`, `/stats`) take the student's local date and time-zone offset so "today" means *their* today:

| Query | Meaning |
|---|---|
| `today` | required, local date `YYYY-MM-DD` |
| `tzOffset` | optional, minutes, exactly what `new Date().getTimezoneOffset()` returns (New York in winter = `300`). Default `0` |

| Status | Meaning |
|---|---|
| 400 | Malformed JSON, or an update with no editable fields |
| 401 | Missing, invalid or expired token, or wrong login credentials |
| 404 | Not found, including another user's resources |
| 409 | Duplicate email or course name |
| 422 | Validation failed. `details` maps each field to its message |
| 429 | Too many auth attempts |
| 503 | `/api/health` only: a dependency (MongoDB) is down |

---

## Health

### `GET /api/health`
Used by Render's health check, the CI/CD smoke test and the uptime monitor. **200** when every check is `up`, otherwise **503** with `"status": "degraded"`.
```json
{
  "status": "ok",
  "service": "studysync-api",
  "version": "1.0.0",
  "commit": "a0d78d2…",
  "uptimeSeconds": 5321,
  "checks": { "database": "up" },
  "time": "2026-11-16T23:30:46.818Z"
}
```

## Auth (SSS-1, SSS-2)

### `POST /api/auth/register`
| Field | Rules |
|---|---|
| `name` | 1–60 characters |
| `email` | valid email, unique (case-insensitive) |
| `password` | 8–128 characters |

**201**
```json
{ "user": { "id": "…", "name": "Sam", "email": "sam@school.edu", "availableHoursPerDay": 4, "remindersEnabled": true, "createdAt": "…", "updatedAt": "…" }, "token": "eyJ…" }
```
**409** when the email already exists.

### `POST /api/auth/login`
Body: `{ "email", "password" }` → **200** `{ user, token }`, or **401** `Invalid email or password`.

### `GET /api/auth/me` 🔒
**200** `{ user }`

### `PATCH /api/auth/me` 🔒 (SSS-5)
Updates the name and study-plan settings. Email and password hash cannot be changed here.

| Field | Rules |
|---|---|
| `name` | optional, 1–60 characters |
| `availableHoursPerDay` | optional, 1–16 (decimals allowed). The most the plan schedules on one day |
| `planStrategy` | optional: `balanced` (default), `deadline` or `priority` |

**200** `{ user }` · **400** if no field is given · **422** on invalid values.

## Courses (SSS-3) 🔒

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/courses` | – | `200 { courses: Course[] }`, sorted by name (case-insensitive) |
| POST | `/api/courses` | `{ name, color, creditHours }` | `201 { course }` |
| GET | `/api/courses/:id` | – | `200 { course }` |
| PATCH | `/api/courses/:id` | any of `name`, `color`, `creditHours` | `200 { course }` |
| DELETE | `/api/courses/:id` | – | `204`. Also soft-deletes the course's tasks |

Rules: `name` 1–80 characters and unique per user (case-insensitive) · `color` `#RRGGBB` · `creditHours` 0–12.

```json
{ "id": "…", "userId": "…", "name": "Calculus II", "color": "#d9503f", "creditHours": 4, "deletedAt": null, "createdAt": "…", "updatedAt": "…" }
```

## Tasks (SSS-4) 🔒

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/tasks?courseId=&status=` | – | `200 { tasks: Task[] }` in due-date order (then priority, then title) |
| POST | `/api/tasks` | see fields | `201 { task }` |
| GET | `/api/tasks/:id` | – | `200 { task }` |
| PATCH | `/api/tasks/:id` | any editable field | `200 { task }` |
| PATCH | `/api/tasks/:id/complete` | `{ "completed": true \| false }` | `200 { task }` |
| DELETE | `/api/tasks/:id` | – | `204` |

Query: `courseId` (optional ObjectId) · `status` = `all` (default), `open` or `completed`.

| Field | Rules |
|---|---|
| `title` | required, 1–120 characters |
| `courseId` | required, must be one of your active courses |
| `type` | required: `assignment`, `exam`, `project` or `reading` |
| `dueDate` | required, ISO 8601 (e.g. `2026-11-20T23:59:00.000Z`) |
| `estimatedHours` | required, 0.5–200 |
| `priority` | optional: `low`, `medium` (default) or `high` |
| `notes` | optional, up to 500 characters |

`userId`, `completed`, `completedAt` and `deletedAt` are set by the server and ignored if a client sends them.

```json
{ "id": "…", "userId": "…", "courseId": "…", "title": "Midterm exam", "type": "exam", "dueDate": "2026-11-14T22:00:00.000Z", "priority": "high", "estimatedHours": 6, "notes": "", "completed": false, "completedAt": null, "deletedAt": null, "createdAt": "…", "updatedAt": "…" }
```

## Study plan (SSS-5) 🔒

### `GET /api/plan?today=&tzOffset=&days=&strategy=`

Computes the plan from your open tasks, your saved settings and the focus time already logged. Nothing is stored.

| Query | Rules |
|---|---|
| `today`, `tzOffset` | see *Day-based endpoints* above |
| `days` | optional, 1–60 (default 7) |
| `strategy` | optional override of the saved `planStrategy` |

**200**
```json
{
  "plan": {
    "strategy": "balanced",
    "hoursPerDay": 4,
    "days": [
      {
        "date": "2026-11-16",
        "capacityHours": 4,
        "plannedHours": 3.5,
        "blocks": [
          { "taskId": "…", "courseId": "…", "title": "Problem set 7", "type": "assignment",
            "priority": "high", "dueDate": "2026-11-15T23:59:00.000Z", "hours": 2 }
        ]
      }
    ],
    "warnings": [
      { "taskId": "…", "title": "Midterm exam", "dueDate": "…", "kind": "not-enough-time", "shortfallHours": 2.5 }
    ],
    "totals": { "remainingHours": 37.5, "plannedHours": 24 }
  }
}
```

`kind` is `overdue` (deadline already passed) or `not-enough-time` (the deadline is inside the window, but the hours don't fit before it). How blocks are allocated is explained in [ARCHITECTURE.md §4](ARCHITECTURE.md#4-the-scheduling-engine-sss-5).

### `GET /api/plan/strategies`
**200** `{ strategies: [{ id, label, description }] }`

## Focus sessions (SSS-8) 🔒

| Method | Path | Body / query | Response |
|---|---|---|---|
| POST | `/api/sessions` | `{ taskId?, minutes, startedAt? }` | `201 { session }` |
| GET | `/api/sessions?from=&to=&taskId=` | all optional (ISO dates / ObjectId) | `200 { sessions }`, newest first (max 500) |

| Field | Rules |
|---|---|
| `taskId` | optional, or `null` for general study. Must be one of your active tasks (**422** otherwise) |
| `minutes` | required, whole number 1–240 |
| `startedAt` | optional ISO date, defaults to *now − minutes*. Cannot be in the future |

```json
{ "id": "…", "userId": "…", "taskId": "…", "courseId": "…", "startedAt": "2026-11-16T20:35:00.000Z", "minutes": 25, "createdAt": "…", "updatedAt": "…" }
```

Logged minutes are subtracted from the task's remaining hours in `/api/plan`.

## Progress stats (SSS-10) 🔒

### `GET /api/stats?today=&tzOffset=&days=`
`days` is optional, 7–90 (default 14). "This week" is the rolling last 7 days including today.

```json
{
  "stats": {
    "range": { "from": "2026-11-03", "to": "2026-11-16" },
    "daily": [{ "date": "2026-11-16", "minutes": 50, "tasksCompleted": 1 }],
    "totals": {
      "focusMinutesThisWeek": 450, "focusMinutesLastWeek": 225,
      "tasksCompletedThisWeek": 1, "tasksCompletedLastWeek": 0,
      "streakDays": 7, "openTasks": 9, "openHours": 37.5, "focusMinutesAllTime": 675
    },
    "courses": [
      { "courseId": "…", "name": "Calculus II", "color": "#d9503f",
        "tasksTotal": 2, "tasksDone": 0, "estimatedHours": 8, "focusMinutes": 225 }
    ]
  }
}
```

`streakDays` counts consecutive days with focus time ending today, or yesterday if nothing has been logged yet today.

