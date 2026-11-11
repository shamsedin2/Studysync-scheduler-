#!/usr/bin/env bash
#
# Publishes the Sprint 1 history to GitHub as REAL pull requests.
#
# Each feature branch is opened as a PR against main (with the description
# from docs/pull-requests/), GitHub Actions runs CI on it, and after you press
# Enter it is merged with a merge commit — in story order.
#
# Requirements:
#   - GitHub CLI installed and logged in:   gh auth login
#   - An EMPTY public GitHub repo added as origin:
#       git remote add origin https://github.com/<you>/studysync-scheduler.git
#
# Usage (from the repository root):
#   bash scripts/open-pull-requests.sh
#
set -euo pipefail

BRANCHES=(
  "feature/SSS-1-SSS-2-authentication|SSS-1 & SSS-2: user registration and login API|01-SSS-1-SSS-2-authentication.md"
  "feature/SSS-3-course-management|SSS-3: course management API|02-SSS-3-course-management.md"
  "feature/SSS-4-task-management|SSS-4: task management API|03-SSS-4-task-management.md"
  "feature/SSS-1-SSS-2-auth-ui|SSS-1 & SSS-2: sign-up and login screens|04-SSS-1-SSS-2-auth-ui.md"
  "feature/SSS-3-SSS-4-courses-tasks-ui|SSS-3 & SSS-4: courses, tasks and dashboard screens|05-SSS-3-SSS-4-courses-tasks-ui.md"
  "docs/readme-architecture|Docs: README, architecture, API and deployment guides|06-docs-readme-architecture.md"
)

command -v gh >/dev/null || { echo "GitHub CLI (gh) is not installed: https://cli.github.com"; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "Run 'gh auth login' first."; exit 1; }
git remote get-url origin >/dev/null 2>&1 || { echo "Add your GitHub repo first: git remote add origin <url>"; exit 1; }

echo "→ Pushing the initial scaffold commit as main"
git push origin "sprint-1-start:refs/heads/main"

echo "→ Pushing feature branches"
for entry in "${BRANCHES[@]}"; do
  git push origin "${entry%%|*}"
done

for entry in "${BRANCHES[@]}"; do
  IFS='|' read -r branch title body <<<"$entry"
  echo
  echo "→ Opening PR: $title"
  url=$(gh pr create --base main --head "$branch" --title "$title" --body-file "docs/pull-requests/$body")
  echo "  $url"

  echo "  Waiting for CI checks (Ctrl+C to stop here and merge on GitHub yourself)…"
  sleep 8
  gh pr checks "$url" --watch || echo "  ⚠ Checks failed or none reported. Review the PR before merging."

  read -r -p "  Press Enter to merge this PR into main… "
  gh pr merge "$url" --merge
done

echo
echo "→ Syncing local main with GitHub"
git fetch origin
git checkout main
git reset --hard origin/main
git branch --set-upstream-to=origin/main main
echo "Done. All Sprint 1 pull requests are open and merged on GitHub."
