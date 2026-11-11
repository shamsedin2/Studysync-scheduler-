## Summary
Completes the Sprint 1 MVP UI: dashboard, courses and tasks.

## Jira story
SSS-3 · SSS-4

## Changes
- `useCourses` and `useTasks` hooks as the frontend data layer
- **Courses page**: course cards with color spine, stats and progress; create/edit modal with color picker; delete confirmation that says how many tasks will be removed
- **Tasks page**: grouped Overdue / Next 7 days / Later; course and status filters (also in the URL); validated task form; optimistic complete checkbox
- **Dashboard**: first-run onboarding, 7-day deadline strip, next five tasks, per-course progress
- Self-hosted fonts; mobile layout fixes from visual review
- `npm run dev:memory` demo server

## How to test
1. `cd client && npm test`: 30 tests
2. Manual: follow the checklist in `docs/DEPLOYMENT.md` §6

## Screenshots
See `docs/screenshots/`.

## Checklist
- [x] Tests added and passing
- [x] Lint and build pass
- [x] Verified end-to-end in a browser
