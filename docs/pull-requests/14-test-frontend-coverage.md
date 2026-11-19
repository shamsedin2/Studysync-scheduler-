## Summary
Expands the web app's tests from 65 to 171 so every screen and every critical component is tested, and makes CI fail if web coverage drops.

## Jira story
Sprint 3: Comprehensive testing

## Changes
- **Unit / component:** course and task forms (validation, editing, 409 / 422 / network errors), register page, `AuthContext` (login, logout, 401, profile updates), `useTasks` (sorting and filter rules), API client interceptors run against a fake Axios adapter, `TodayPlan` + plan warnings, `FocusChart` tooltips and table
- **Integration:** every screen rendered with its real hooks, dialogs, toasts and router; only the HTTP modules are mocked. Route guards and navigation (`App.test.jsx`), tasks, courses (delete cascades to tasks), calendar (plan + tasks + courses), progress, focus timer logging a session with a fake clock
- **CI:** `@vitest/coverage-v8`, `npm run test:coverage`, thresholds 85 / 80 / 75 / 85, `web-coverage` artifact uploaded on every run

## How to test
- `cd client && npm run test:coverage`: 171 tests pass; about 92 % statement coverage

## Checklist
- [x] All tests pass (118 API + 171 web)
- [x] Lint passes
- [x] Production build succeeds
