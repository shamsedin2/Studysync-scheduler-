# API reference

Base URL: `http://localhost:5000/api` locally, or `https://<render-service>.onrender.com/api` in production.

- Requests and responses use JSON.
- Protected routes need `Authorization: Bearer <token>`.
- Errors always look like this:

```json
{ "error": { "message": "Please fix the highlighted fields.", "details": { "title": "Title is required" } } }
```

| Status | Meaning |
|---|---|
| 400 | Malformed JSON, or an update with no editable fields |
| 401 | Missing, invalid or expired token, or wrong login credentials |
| 404 | Not found, including another user's resources |
| 409 | Duplicate email or course name |
| 422 | Validation failed. `details` maps each field to its message |
| 429 | Too many auth attempts |

---

## Health

### `GET /api/health`
```json
{ "status": "ok", "service": "studysync-api", "time": "2026-11-11T23:30:46.818Z" }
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

## Courses (SSS-3) 🔒

| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/api/courses` | – | `200 { courses: Course[] }`, sorted by name |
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
