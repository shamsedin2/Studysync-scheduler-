## Summary
StudySync now plans your study time. It splits each open task's remaining estimated hours into daily study blocks before the deadline, limited by how many hours a day you can study.

## Jira story
SSS-5: Automatic study plan

## Changes
- **Strategy pattern**: `services/scheduling/strategies.js` defines *Balanced*, *Deadline first* and *Priority first* behind one interface (`order`, `dailyCapUnits`); `planner.js` is written once against it
- Pure `generatePlan()`: half-hour units, daily capacity, a noon cut-off for the due day, overdue work first, shortfall warnings
- `GET /api/plan`, `GET /api/plan/strategies`, and `PATCH /api/auth/me` for hours per day and strategy (`User.planStrategy`)
- Time-zone-safe day math (`utils/dayKeys.js`): the client sends `today` and `tzOffset`
- UI: *Today's plan* panel on the dashboard with warnings and a *Plan settings* dialog. The plan refreshes when tasks change

## How to test
- `cd server && npm test`: 18 planner/strategy tests, 5 day-math tests, 12 plan/settings API tests
- `cd client && npm test`: settings dialog and date helper tests
- Manually: add tasks → Dashboard → *Today's plan* → *Settings* → change the hours and strategy and watch the plan change

## Checklist
- [x] Tests added and passing
- [x] Lint passes
- [x] No secrets committed
- [x] Docs updated (API.md, ARCHITECTURE.md)
