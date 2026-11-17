## Summary
A Monday–Sunday calendar showing each day's planned study blocks and every deadline, so students can see their whole week at once.

## Jira story
SSS-6: Weekly calendar view

## Changes
- `/calendar` page: day columns with a load bar (planned vs capacity), deadlines with times, and study blocks in course colors
- Previous / next / this-week navigation. The plan is requested far enough ahead to cover the week shown (max 60 days)
- Plan warnings and settings are also available here
- Columns become stacked rows below 1180 px (tablet and phone)
- Pure helpers `buildWeek`, `planDaysFor`, `weekSummary` in `utils/calendar.js`

## How to test
- `cd client && npm test`: 5 calendar helper tests
- Manually: *Calendar* → check today's column matches *Today's plan*; go to next week; resize to 390 px

## Checklist
- [x] Tests added and passing
- [x] Lint passes
- [x] No secrets committed
