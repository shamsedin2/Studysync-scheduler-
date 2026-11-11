## Summary
Adds user registration and JWT login to the API, the foundation every other story depends on.

## Jira story
SSS-1 — Create an account · SSS-2 — Log in and stay logged in

## Changes
- **Repository pattern** (`server/src/repositories/`): `MongooseRepository` for production and `InMemoryRepository` for tests
- **Auth service**: bcrypt password hashing, one generic login error, constant-time comparison so registered emails can't be detected, 7-day JWT
- **Endpoints**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- `authenticate` middleware for protected routes; express-validator rules with field-level 422 errors; rate limiting on auth routes
- Composition root (`container.js`) wiring repositories → services → controllers

## How to test
1. `cd server && npm test`: 21 auth tests pass
2. `npm run dev:memory`, then `curl -X POST localhost:5000/api/auth/register -H 'Content-Type: application/json' -d '{"name":"Sam","email":"sam@x.edu","password":"password1"}'`
3. Repeat the request: **409** duplicate email

## Checklist
- [x] Tests added and passing
- [x] Lint passes
- [x] No secrets committed (`.env.example` only)
