## Summary
A Pomodoro focus timer. Each finished focus period is logged against a task and comes off the hours the study plan still schedules for it.

## Jira story
SSS-8: Focus timer

## Changes
- Server: `StudySession` model, `POST/GET /api/sessions`; sessions only on your own active tasks; no future start times
- Plan integration: logged minutes are subtracted from a task's remaining hours
- **State pattern**: `features/focus/timerMachine.js` is a transition table (idle / running / paused × focus / short break / long break) with illegal events ignored. It counts from an absolute end time, so background tabs don't drift
- `/focus` page: task picker (preselected from a plan block's *Focus* button), ring timer, pause/resume, *Finish & log*, skip break, focus/break lengths, today's sessions, logged vs estimated time; countdown in the tab title, plus a chime

## How to test
- `cd server && npm test`: 9 session API tests, including the sessions → plan integration
- `cd client && npm test`: 14 state machine tests
- Manually: Dashboard → *Focus* on a block → Start → after 2+ minutes *Finish & log* → the toast and the task's logged time update; the dashboard plan shrinks

## Checklist
- [x] Tests added and passing
- [x] Lint passes
- [x] No secrets committed
- [x] API.md updated
