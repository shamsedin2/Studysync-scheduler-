## Summary
A progress page showing how studying is going: weekly totals compared with last week, a daily focus-time chart, a streak and progress per course.

## Jira story
SSS-10: Progress charts

## Changes
- `GET /api/stats`: daily focus minutes and completions, rolling-week totals vs the previous week, streak, open work, per-course totals. `computeStats()` is pure
- `/progress` page: four stat tiles, an SVG column chart (thin rounded columns, clean minute ticks, peak label, hover and keyboard tooltips, *Show as table*), a per-course table with inline bars, and a 2-week / 30-day toggle
- No chart library (keeps the bundle small); fully keyboard- and screen-reader-accessible

## How to test
- `cd server && npm test`: 6 stats unit tests and 3 API tests (end to end: tasks + sessions → stats; user isolation)
- `cd client && npm test`: chart scale tests
- Manually: log a couple of focus sessions → *Progress* → hover or Tab through the columns → *Show as table*

## Checklist
- [x] Tests added and passing
- [x] Lint passes
- [x] No secrets committed
