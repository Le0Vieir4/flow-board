# Staging baseline and release rehearsal

Phase 7 tracks what has been verified in `PROGRESS.md`. This runbook is the outstanding acceptance gate for a fresh-database deployment. Use an isolated staging host and disposable staging data; do not run the fresh-volume steps against production.

## Local Docker rehearsal (2026-11-06)

Docker Compose v5.5.1 / Engine 29.8.2 built all three images on a fresh, isolated `flowboard-phase7` volume using `.env.production.example` and an ephemeral JWT secret. The migration service exited 0; `drizzle.__drizzle_migrations` contained five records. Postgres became healthy, the API and web started, and `/`, `/login`, `/register` returned 200 while unauthenticated `/dashboard` returned 307. API registration, board/task/comment persistence, anonymous read-only share, guest write rejection, and two-client WebSocket presence plus board-change broadcast passed. After server/web restart, stored board/task/comment counts remained intact.

Observed defect: an unrelated authenticated user's board read is denied, but `ForbiddenException` is serialized as HTTP 500 instead of 403. This needs correction in Phase 8. The local rehearsal did not use public TLS or a real email provider; the critical journey checklist below is still outstanding for external staging.

## Prerequisites

- Docker with Compose available to the shell (`docker compose version`). Docker Desktop WSL integration must be enabled if running from WSL.
- A staging-only environment file based on `.env.production.example`, with a unique database password and matching `DATABASE_URL`, strong `JWT_SECRET`, HTTPS `WEB_URL`/`AUTH_REDIRECT_URL`/`NEXT_PUBLIC_API_URL`, WSS `NEXT_PUBLIC_WS_URL`, and an email sender configured for the auth-flow checks. Do not commit the file. Build-time `NEXT_PUBLIC_*` values require rebuilding the web image after a change.
- Public web and API origins reachable via TLS, with the OAuth callback URLs configured if those providers are enabled. The staging setup must support the app's cookie policy (`Secure`, `SameSite=Lax`).

## Baseline checks

Run from the repository root and record the commit ID and command results:

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm typecheck
pnpm lint
pnpm --filter @flow/server test
```

## Fresh deployment rehearsal

Use a separate Compose project/volume for staging. Only use `down --volumes` on this disposable project when intentionally repeating the fresh-database rehearsal.

```sh
docker compose --env-file .env.staging -f docker-compose.prod.yml -p flowboard-stage up -d --build
docker compose --env-file .env.staging -f docker-compose.prod.yml -p flowboard-stage ps -a
docker compose --env-file .env.staging -f docker-compose.prod.yml -p flowboard-stage logs migrate
```

Confirm the `migrate` service exited successfully, the server and web remain running, and migrations `0000`–`0004` are present in the staging database. Check the actual public web/API URLs and server logs for startup errors. Retest after a normal restart to confirm persistent data survives. Do not count a local Next.js build as a database/API smoke test.

## Critical journey checklist

Record pass/fail, evidence, and environment for each item. Use two independent browser sessions where specified.

- [ ] Landing, login, and register render on the public staging origin; unauthenticated dashboard redirects.
- [ ] Register an account, receive and use its email verification link, log out, and log back in.
- [ ] Request and complete password reset, then verify the old password fails and the new password works.
- [ ] Create a board and task, reload, and confirm persistence; move the task and add a comment.
- [ ] Add a second account as a board member and verify board access is denied to an unrelated account.
- [ ] In two sessions on the same board, verify presence, task movement, comments, and notification updates; disconnect/reconnect one session and repeat.
- [ ] Open a public read-only share link without a session and confirm it cannot mutate board data.
- [ ] Check server/web logs and browser console/network for unexpected errors during these journeys.

## Phase 7 completion gate

The phase is complete when the baseline checks and fresh deployment rehearsal pass on the same commit, all critical journeys above are recorded, and failures have an owner or a fix. Later phases expand this into automated coverage, security hardening, operational monitoring, backup/restore, and release automation.
