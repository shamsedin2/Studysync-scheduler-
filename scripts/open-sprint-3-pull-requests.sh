#!/usr/bin/env bash
#
# Publishes the Sprint 3 work to GitHub as REAL pull requests, one per story.
#
# Each branch is pushed and opened as a PR against main (description from
# docs/pull-requests/), GitHub Actions runs the CI checks on it, and after you
# press Enter it is merged with a merge commit, in story order. Once the deploy
# secrets are configured (docs/CI_CD.md), each merge also deploys.
#
# Requirements:
#   - GitHub CLI installed and logged in:   gh auth login
#   - origin points at your GitHub repo, and its main already has the Sprint 1
#     history (if it does not, push everything with `git push -u origin main`
#     instead; see docs/GIT_WORKFLOW.md, Option B)
#
# Usage (from the repository root):
#   bash scripts/open-sprint-3-pull-requests.sh
#
set -euo pipefail

SPRINT_1_END="ef0e2fb"   # "Merge branch 'docs/readme-architecture'"

BRANCHES=(
  "feature/SSS-5-study-plan|SSS-5: automatic study plan|07-SSS-5-study-plan.md"
  "feature/SSS-6-weekly-calendar|SSS-6: weekly calendar|08-SSS-6-weekly-calendar.md"
  "feature/SSS-8-focus-timer|SSS-8: focus timer and study sessions|09-SSS-8-focus-timer.md"
  "feature/SSS-10-progress-charts|SSS-10: progress charts|10-SSS-10-progress-charts.md"
  "chore/sprint-3-hardening|Sprint 3: CI/CD pipeline, monitoring and error handling|11-chore-sprint-3-hardening.md"
  "docs/sprint-3-documentation|Sprint 3: documentation|12-docs-sprint-3-documentation.md"
  "fix/keep-session-when-offline|Fix: keep the session when the server is unreachable|13-fix-keep-session-when-offline.md"
  "test/frontend-coverage|Sprint 3: web tests for every screen and coverage in CI|14-test-frontend-coverage.md"
  "docs/final-sprint-3-docs|Sprint 3: user-story history and final docs|15-docs-final-sprint-3-docs.md"
)

command -v gh >/dev/null || { echo "GitHub CLI (gh) is not installed: https://cli.github.com"; exit 1; }
gh auth status >/dev/null 2>&1 || { echo "Run 'gh auth login' first."; exit 1; }
git remote get-url origin >/dev/null 2>&1 || { echo "Add your GitHub repo first: git remote add origin <url>"; exit 1; }

git fetch origin
if ! git merge-base --is-ancestor "$SPRINT_1_END" origin/main 2>/dev/null; then
  echo "origin/main does not contain the Sprint 1 history ($SPRINT_1_END)."
  echo "Either run scripts/open-pull-requests.sh first (Sprint 1 PRs), or push directly: git push -u origin main"
  exit 1
fi

echo "→ Pushing Sprint 3 branches"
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
echo "Done. All Sprint 3 pull requests are open and merged on GitHub."
