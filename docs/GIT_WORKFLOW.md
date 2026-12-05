# Git workflow

## Branching model

- **`main`** is always deployable. Render and Vercel deploy every commit that lands on it.
- **Feature branches** are named after the Jira story: `feature/SSS-<n>-<short-name>`. Docs-only work uses `docs/<topic>`.
- Every branch reaches `main` through a **pull request** that uses `.github/pull_request_template.md` and passes CI (lint, tests, build).
- PRs are merged with **"Create a merge commit"** so each story shows up as one unit in `git log --graph`.

## Commit messages

[Conventional Commits](https://www.conventionalcommits.org/): `type(scope): summary`. The summary says *what* changed, and the body says *why* and lists the details.

| Type | Used for |
|---|---|
| `feat` | New user-facing behavior |
| `fix` | Bug fix |
| `perf` | Performance improvement |
| `test` | Tests only |
| `docs` | Documentation only |
| `chore` | Tooling, config, dev scripts |

Example from this repo:

```
feat(courses): add course CRUD API with ownership checks and soft delete (SSS-3)

- Course model with name, color (hex) and credit hours; indexed by userId
- Service scopes every query to the logged-in user (others' courses 404)
- Rejects duplicate course names per user (case-insensitive)
- DELETE soft-deletes and publishes course.deleted
- 10 API tests for CRUD, auth, ownership and validation
```

## Sprint 1 history

The work was split into six branches, each built on top of the previous one in story order:

| # | Branch | Story | Commits |
|---|---|---|---|
| — | `main` @ tag `sprint-1-start` | Project scaffold: Vite + Express, CI, Render/Vercel config | 1 |
| 1 | `feature/SSS-1-SSS-2-authentication` | Registration and login API | 3 |
| 2 | `feature/SSS-3-course-management` | Course CRUD API, EventBus | 3 |
| 3 | `feature/SSS-4-task-management` | Task CRUD API, filters, completion | 2 |
| 4 | `feature/SSS-1-SSS-2-auth-ui` | Design system, auth screens, app shell | 2 |
| 5 | `feature/SSS-3-SSS-4-courses-tasks-ui` | Dashboard, courses and tasks screens | 6 |
| 6 | `docs/readme-architecture` | README and docs | 1 |

The pull request description for each branch is in [`docs/pull-requests/`](pull-requests/). The repo keys SSS-1 to SSS-4 correspond to the Jira stories SSS-68 to SSS-71; see the mapping table in the [README](../README.md#agile-process-and-jira-traceability).

```bash
git log --graph --oneline --all
```

## Publishing to GitHub

### Option A: real pull requests (recommended for grading)

Local `main` already contains every branch merged. To recreate that on GitHub as **six real, CI-checked pull requests**:

```bash
gh auth login                                    # once
git remote add origin https://github.com/<you>/studysync-scheduler.git   # empty public repo
bash scripts/open-pull-requests.sh
```

The script pushes the scaffold commit as `main`, pushes the six branches, and then, for each branch in order, opens the PR with its description, waits for GitHub Actions, and merges it when you press Enter. Because each branch is stacked on the one before it, every PR shows only that story's commits.

Prefer clicking? Push with `git push origin sprint-1-start:refs/heads/main` and `git push origin --all`. Then on GitHub, open and merge the PRs **one at a time in the order above**, pasting each description from `docs/pull-requests/`.

### Option B: push the finished history directly

```bash
git remote add origin https://github.com/<you>/studysync-scheduler.git
git push -u origin main
git push origin --all --tags
```

This publishes the same code and branch history, but the merges won't appear as pull requests on GitHub.

## For Sprint 2 onward

```bash
git checkout main && git pull
git checkout -b feature/SSS-5-scheduling-engine
# …commit early and often…
git push -u origin feature/SSS-5-scheduling-engine
gh pr create --fill          # or open the PR on github.com
```

Turn on **Settings → Branches → Require status checks** for `main` so a PR can't merge until CI is green.
