# Sprint history and user stories

This is the record of every StudySync user story: what was promised, what shipped, and what changed along the way. It matches the [Jira board](https://holyfamily-team-b9c5ga15.atlassian.net/jira/software/projects/SSS/boards/36/backlog). The same **completion notes** are posted as comments on each Jira story (see [Jira status](#jira-status)).

| Story | Title | Sprint | Status |
|---|---|---|---|
| SSS-1 | Create an account | 1 | ✅ Done |
| SSS-2 | Log in and stay logged in | 1 | ✅ Done |
| SSS-3 | Manage my courses | 1 | ✅ Done |
| SSS-4 | Manage tasks with due dates and estimated hours | 1 | ✅ Done |
| SSS-5 | Automatic study plan | 2 | ✅ Done |
| SSS-6 | Weekly calendar | 2 | ✅ Done |
| SSS-7 | Google Calendar sync | — | ⏸ Moved to backlog |
| SSS-8 | Focus timer | 2 | ✅ Done |
| SSS-9 | Email reminders | — | ⏸ Moved to backlog |
| SSS-10 | Progress charts | 3 | ✅ Done |

Sprint 3 also included three pieces of non-feature work tracked on the board: **testing**, **CI/CD and production readiness**, and **documentation** (bottom of this page).

---

## Jira key mapping

The branches and commits in this repo use working keys SSS-1 to SSS-10, assigned before the backlog was rebuilt in Jira. Each one matches a Jira story, and each Jira story has a comment that links to its commits.

| Repo key | Jira story | Status in Jira |
|---|---|---|
| SSS-1 | [SSS-68](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-68) Create an account | Done |
| SSS-2 | [SSS-69](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-69) Log in and stay logged in | Done |
| SSS-3 | [SSS-70](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-70) Manage courses | Done |
| SSS-4 | [SSS-71](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-71) Manage tasks | Done |
| SSS-5 | [SSS-72](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-72) Automatic study plan | Done |
| SSS-6 | [SSS-73](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-73) Weekly calendar | Done |
| SSS-7 | [SSS-74](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-74) Google Calendar sync | Not done (backlog) |
| SSS-8 | [SSS-75](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-75) Focus timer | Done |
| SSS-9 | [SSS-76](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-76) Email reminders | Not done (backlog) |
| SSS-10 | [SSS-77](https://holyfamily-team-b9c5ga15.atlassian.net/browse/SSS-77) Progress charts | Done |

## Sprint 1: accounts, courses and tasks (MVP)

### SSS-1 Create an account
*As a new student, I want to sign up with my email and a password so that my courses and plans are saved to my account.*

- **Acceptance criteria:** an email plus an 8+ character password creates the account and opens the dashboard · duplicate emails are rejected · passwords are stored hashed
- **Completion notes:** `POST /api/auth/register` with express-validator rules; bcrypt hashing; a duplicate email returns 409 and the message is shown on the email field. Branches `feature/SSS-1-SSS-2-authentication` (API) and `feature/SSS-1-SSS-2-auth-ui` (screens).
- **Variations:** the form also asks to confirm the password. A race between two sign-ups with the same email is handled too (unique index → 409).
- **Tests:** `auth.api.test.js`, `authService.test.js`, `RegisterPage.test.jsx`

### SSS-2 Log in and stay logged in
*As a returning student, I want to log in and stay logged in so that I don't have to sign in every time.*

- **Acceptance criteria:** valid credentials return a JWT · one generic error for a wrong email *or* password · the session lasts 7 days
- **Completion notes:** 7-day JWT, restored on reload by `AuthContext`; protected routes send visitors to `/login` and back to the page they wanted afterwards. Login is rate-limited (30 tries / 15 min).
- **Variations:** login always runs a bcrypt comparison, even for unknown emails, so response time doesn't reveal who has an account. **Sprint 3 bug fix:** an unreachable server no longer logs the user out; only a real 401 does ([TESTING.md](TESTING.md#bug-found-during-final-testing)).
- **Tests:** `auth.api.test.js`, `LoginPage.test.jsx`, `RouteGuards.test.jsx`, `AuthContext.test.jsx`, `App.test.jsx`

### SSS-3 Manage my courses
*As a student, I want to add the courses I'm taking with a color and credit hours so that my tasks are organized by class.*

- **Acceptance criteria:** create, edit and delete courses with name, color and credit hours · courses appear on the dashboard and as task filters
- **Completion notes:** `/api/courses` CRUD scoped to the signed-in user; course cards with stats; the delete dialog says how many tasks will be removed with the course.
- **Variations:** delete is a *soft* delete. It publishes `course.deleted` on the EventBus (Observer pattern), and the task service soft-deletes that course's tasks. Duplicate course names are rejected (case-insensitive).
- **Tests:** `courses.api.test.js`, `CourseFormModal.test.jsx`, `CoursesPage.test.jsx`

### SSS-4 Manage tasks
*As a student, I want to add assignments, exams, projects and readings with a due date and estimated hours so that I know what's due and how much work it is.*

- **Acceptance criteria:** title, course, type, due date, priority and estimated hours · listed in due-date order · mark complete · validated before saving
- **Completion notes:** `/api/tasks` with course and status filters; the tasks page groups by Overdue / Next 7 days / Later, and the filters live in the URL so they survive a refresh.
- **Variations:** ties on the due date are broken by priority, then title, so the order is always stable.
- **Tests:** `tasks.api.test.js`, `taskService.test.js`, `TaskFormModal.test.jsx`, `TaskRow.test.jsx`, `useTasks.test.jsx`, `TasksPage.test.jsx`

---

## Sprints 2 and 3: planning, focus and progress

Sprint 2 (16–29 Nov) delivered SSS-5, SSS-6 and SSS-8. Sprint 3 (30 Nov–6 Dec) delivered SSS-10 plus the testing, CI/CD and documentation work below.

### SSS-5 Automatic study plan
*As a student, I want my study hours planned for me day by day so that I start early instead of cramming.*

- **Acceptance criteria:** remaining hours of every open task are split into daily blocks before the deadline · never more than my hours per day · overdue work first · a warning when a task can't fit
- **Completion notes:** pure scheduling engine (`planner.js`) with three planning strategies behind one interface (**Strategy pattern**): *Balanced*, *Deadline first*, *Priority first*. Settings are saved to the account. *Today's plan* is on the dashboard.
- **Variations:**
  - The plan is **computed on every request, not stored**, so it can never go stale when a task changes.
  - Added a **noon cut-off**: a task due before noon (a 9 AM exam) must be finished the day before.
- **Tests:** `planner.test.js` (18 tests, including each strategy), `plan.api.test.js`, `TodayPlan.test.jsx`, `PlanSettingsModal.test.jsx`

### SSS-6 Weekly calendar
*As a student, I want to see my week at a glance so that I can tell which days are busy.*

- **Acceptance criteria:** Monday–Sunday view with study blocks and deadlines · browse weeks · works on a phone
- **Completion notes:** `/calendar` with a load bar per day (planned vs capacity), deadlines with their time, blocks in course colors, and previous / next / this-week buttons. Stacked layout under 1180 px.
- **Variations:** **no drag-to-reschedule.** Because the plan is computed, a block moved by hand would just be overwritten. A "pin this block" feature would have to come first, so it's on the roadmap.
- **Tests:** `calendar.test.js`, `CalendarPage.test.jsx`

### SSS-8 Focus timer
*As a student, I want a focus timer that records what I studied so that my plan knows how much is left.*

- **Acceptance criteria:** Pomodoro focus and break periods · pick the task I'm working on · finished periods are logged and reduce that task's planned hours
- **Completion notes:** `/api/sessions` plus the `/focus` page. The timer is a transition table (**State pattern**: idle / running / paused × focus / break), so illegal button presses are ignored. The *Focus* button on a plan block opens the timer with that task already chosen.
- **Variations:** added *Finish & log* (end early and keep the minutes), pause/resume and *Skip break*. The timer counts down to an absolute end time, so it stays accurate in a background tab. Timer lengths are saved per device (not per account).
- **Tests:** `timerMachine.test.js` (every transition), `sessions.api.test.js`, `FocusPage.test.jsx`

### SSS-10 Progress charts
*As a student, I want to see how much I've studied so that I stay motivated.*

- **Acceptance criteria:** focus time and tasks completed this week vs last week · a daily chart · progress per course
- **Completion notes:** `/api/stats` and `/progress` with four stat tiles, a daily focus chart with a 2-week / 30-day toggle, and a per-course table.
- **Variations:** added a **study streak**. The chart is hand-built SVG instead of a chart library (saves about 100 KB). It has keyboard tooltips and a *Show as table* view for screen readers.
- **Tests:** `statsService.test.js`, `stats.api.test.js`, `chartScale.test.js`, `FocusChart.test.jsx`, `ProgressPage.test.jsx`

### Stories not completed

| Story | Status | Why |
|---|---|---|
| **SSS-7** Google Calendar sync | Moved to the backlog | Needs third-party credentials (a Google Cloud project and OAuth consent screen). Sprint 3 time went to SSS-5/6/8/10, which deliver the core value. Planned design: a sync module subscribes to the existing EventBus, so current code doesn't have to change. |
| **SSS-9** Email reminders | Moved to the backlog | Needs an email provider account and a scheduled job to send reminders, which the free hosting setup doesn't include. The `remindersEnabled` field is already on the user model. |

### Non-feature work in Sprint 3

| Item | Branch | Result |
|---|---|---|
| Production readiness | `chore/sprint-3-hardening` | Request ids on every response, structured logs, `/api/health` (503 when the database is down), crash screen instead of a blank page |
| CI/CD | `chore/sprint-3-hardening` | GitHub Actions: lint + tests + build on every PR; deploy to Render and Vercel only after they pass; production smoke test; uptime check every 30 minutes ([CI_CD.md](CI_CD.md)) |
| Testing | `test/frontend-coverage` | Web tests grew from 65 to 171, with an integration test for every screen; web coverage measured in CI with thresholds. **289 tests in total** ([TESTING.md](TESTING.md)) |
| Final application testing | `fix/keep-session-when-offline` | Every story checked in a real browser on desktop and phone sizes; one bug found and fixed |
| Documentation | `docs/sprint-3-documentation`, `docs/final-sprint-3-docs` | README, architecture and design patterns, API, testing, debugging, CI/CD, deployment, and this file |

---

## Jira status

The [SSS board](https://holyfamily-team-b9c5ga15.atlassian.net/jira/software/projects/SSS/boards/36/backlog) is up to date:

- Every completed story is **Done**, with a comment holding its completion notes, implementation variations, tests and pull request.
- SSS-74 (Google Calendar sync) and SSS-76 (email reminders) are in the **backlog**, each with a comment explaining why it wasn't completed.
- Stories are grouped into three sprints: *Sprint 1 - Core Functionality (MVP)*, *Sprint 2 - Feature Development* and *Sprint 3 - Testing and Deployment*.
- The instructor has access to the project.
