## Summary
Students can add assignments, exams, projects and readings and work through them in due-date order.

## Jira story
SSS-4 — Add assignments and exams with due dates and estimated hours

## Changes
- `Task` model with type, priority, estimated hours, completion and soft delete; indexes on `{ userId, dueDate }` (NFR-4)
- Tasks sorted by due date → priority → title
- `GET /api/tasks?courseId=&status=` filters, `PATCH /api/tasks/:id/complete`
- A task can only belong to one of the user's own active courses
- Task service subscribes to `course.deleted` and soft-deletes that course's tasks
- Mass-assignment protection (`userId` and `completed` can't be set by clients)

## How to test
`cd server && npm run test:coverage`: 56 tests, about 93% statement coverage

## Checklist
- [x] Tests added and passing
- [x] Lint passes
