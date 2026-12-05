## Summary
Fixes a bug found during Sprint 3 final testing: if the API was down or still waking up when the app loaded, signed-in users were logged out and their saved session deleted.

## Jira story
Sprint 3: Final application testing (bug fix)

## Changes
- `AuthContext`: only a **401** logs out. Network errors, timeouts and 5xx set `status: 'unreachable'` and keep the token
- Route guards show "Can't reach StudySync right now" with *Try again* / *Log out*
- `toApiError`: gateway 5xx without an API body → "The server is unavailable right now. Try again in a minute."
- Docs: TESTING.md (bug write-up), DEBUGGING.md, ARCHITECTURE.md; test counts updated (183)

## How to test
- `cd client && npm test`: 3 new `RouteGuards` tests, 1 new client test
- Manually: sign in, stop the API, reload → the "Can't reach" screen (not the login page); start the API → *Try again* → back in

## Checklist
- [x] Regression tests added and passing
- [x] Lint passes
- [x] Docs updated
