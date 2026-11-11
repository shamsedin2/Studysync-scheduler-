## Summary
Students can create, view, edit and delete their courses.

## Jira story
SSS-3 — Add my courses for the semester

## Changes
- `Course` model (name, hex color, credit hours, soft delete) indexed by `userId`
- `courseService`: every query is scoped to the logged-in user (other users' courses return 404); duplicate names rejected case-insensitively
- **Observer pattern**: `EventBus` publishes `course.deleted` so other modules can react without coupling
- `MongooseRepository` translates `id` → `_id` and treats malformed ids as "not found"
- `/api/courses` CRUD routes with validation

## How to test
`cd server && npm test`: 10 course API tests and 3 EventBus tests

## Checklist
- [x] Tests added and passing
- [x] Lint passes
