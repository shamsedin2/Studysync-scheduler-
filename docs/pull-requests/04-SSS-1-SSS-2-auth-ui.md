## Summary
The React side of sign-up and login, plus the design system and app shell.

## Jira story
SSS-1 · SSS-2

## Changes
- Design system (ink / graph paper / highlighter tokens), accessible `Field`, `Button`, `Modal` (focus trap), toasts
- Axios client: attaches the JWT, normalizes errors into `ApiError`, logs out on 401
- `AuthContext`: session stored in `localStorage` and restored on reload
- Landing page, register and login pages with instant validation; duplicate email shown on the email field
- `ProtectedRoute` and `PublicOnlyRoute`; responsive sidebar/drawer shell

## How to test
1. `cd client && npm test`: 16 tests
2. Run the API (`npm run dev:memory` in `server/`) and the client (`npm run dev`), register, refresh: still logged in

## Checklist
- [x] Tests added and passing
- [x] Lint and build pass
