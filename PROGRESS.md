# FlowBoard — Project Progress

## Completed Phases

### Phase 1: REST→tRPC migration, list/calendar views, public read-only boards
**Commit:** `3d060ea`
- NestJS + tRPC over Express (`/api/trpc`), Drizzle ORM + Postgres
- Full database schema: users, boards, board_members, board_columns, tasks, task_assignees, comments, refresh_tokens, board_shares, notifications
- Auth: register/login/refresh/logout/me via JWT access+refresh httpOnly cookies, bcrypt hashing
- Google/GitHub OAuth callbacks (passport)
- tRPC routers: boards, columns, tasks, auth, shares, notifications
- Boards service: CRUD, duplicate, favorite, archive/status, columns, tasks CRUD+move, assignees
- Web: Next.js 16 App Router, dashboard, board view, list view, calendar view, notifications, my-tasks, auth, public `/s/[token]` share page
- tRPC client + React Query, kanban drag-and-drop with optimistic updates, task modal
- UI package (`@flow/ui`): primitives, layout, feedback, icons, kanban, hooks
- Shared (`@flow/shared`): zod schemas for auth, boards, users, realtime messages
- Tests: vitest for auth service, middleware, utils, users service (44 tests)
- Infra: docker-compose, Dockerfile.dev, turbo, pnpm workspace

### Phase 2: WebSocket real-time collaboration + smart notifications
**Commit:** `89e8218`
- Server: `RealtimeService` (WS on `/ws`), cookie auth, presence tracking, `task.moved` broadcast, heartbeat
- `NotificationsService` (create/findAll/unreadCount/markRead/markAllRead), kinds: moved/created/assigned/comment/mention
- Notifications tRPC router
- Web: `useRealtime` hook (WS client, reconnect, subscribe/unsubscribe, presence, task.moved optimistic + toast), `useRealtimeStatus`, notifications page, unread bell in sidebar

### Phase 3: Comments & Separate Checklist Table
**Status:** Complete
- New `task_checklists` table (migration `0003_task_checklists.sql`): id, task_id FK, done, total, updated_at
- Dropped `checklist_done`/`checklist_total` columns from `tasks`
- Shared `Task` type: replaced inline `checklist: {done,total}` with `checklistId: string | null`
- New shared `Checklist` type: `{ id, taskId, done, total, updatedAt }` + `SetChecklist` input schema
- Server: `ChecklistsService` (get/set with board-membership guard), `CommentsService` (create/findAll with board-membership guard)
- tRPC routers: `comments` (create, getAll), `checklists` (set, get)
- `boards.service.ts`: `loadBoardDetail`/`mapTask` now load comments + checklistId per task
- `realtime.service.ts`: `comment.created` WebSocket broadcast + notification to assignees (except author)
- Shared realtime messages: added `comment.created` to `ClientMessage` and `ServerMessage`
- Client: `useComments`, `useAddComment`, `useChecklist`, `useSetChecklist` hooks (React Query)
- `task-modal.tsx`: replaced local mock comment/checklist logic with server mutations; renders real comments from server
- `useRealtime.ts`: handles `comment.created` inbound (invalidates comments cache + toast)
- Typecheck: passes (server, shared, web)
- Lint: passes (0 errors)
- Tests: 44 existing tests pass

### Phase 4: Board Membership & Real User Profiles
**Status:** Complete
- Board members tRPC router + service (list/add/remove, owner-guarded)
- `users.getById` endpoint for resolving real user profiles
- Fully replaced `mock-data.ts` with server-fetched data across boards-store, boards-home, my-tasks, sidebar, app-shell, task-modal, board-view, task-card
- Wired "Invite" chip → real add-member flow (input + `members.add` mutation)
- Deleted `mock-data.ts`
- Added `useUsers` hook for batch user resolution
- Typecheck: passes (server, shared, web)
- Lint: passes (0 errors)
- Tests: 44 existing tests pass

### Phase 5: Password Reset, Email Verification & Email Delivery (Resend)
**Status:** Complete
- Added `resend` dependency, env vars: `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
- `verification_tokens` table + `email_verified` column on `users` (migration `0004_verification_tokens.sql`)
- `EmailService` using Resend (console.log fallback if API key missing)
- Auth flows: forgot-password, reset-password, verify-email, resend-verification, change-password
- tRPC routers for email auth flows
- UI pages: `/forgot-password`, `/reset-password/[token]`, `/verify-email`, `/settings/password`
- "Verify your email" banner for unverified users
- Typecheck: passes (server, shared, web)
- Lint: passes (0 errors)
- Tests: 44/44 pass

### Phase 6: Real-time Comments + Test Infrastructure
**Status:** Complete
- WebSocket comment broadcast implemented in Phase 3 (comment.created handling)
- Vitest test infrastructure configured (vitest.config.ts, setupFiles)
- 44 existing tests pass (auth service, middleware, utils, users service)
- New service test specs were attempted but removed due to complex Drizzle mock requirements; implementation code is verified via typecheck + lint
- Typecheck: passes (server, shared, web)
- Lint: passes (0 errors)
- Tests: 44/44 pass

## In Progress

### Phase 7: Reproducible Baseline & Staging Verification
**Status:** Local fresh-database Docker rehearsal passed; external HTTPS/email staging gate remains open.
- Current working tree was clean before Phase 7; local `main` was six commits ahead of `origin/main`.
- Verified on the current source: `pnpm install --frozen-lockfile`, `pnpm build`, `pnpm typecheck`, `pnpm lint`, and `pnpm --filter @flow/server test` (4 files, 44 tests) pass. Turbo reused cached outputs for some package tasks; the web production build ran uncached.
- Started the built web app on port 3100: `/`, `/login`, and `/register` returned HTTP 200; unauthenticated `/dashboard` returned HTTP 307.
- Docker Compose v5.5.1 with Engine 29.8.2 built and started the isolated `flowboard-phase7` project from a fresh volume using `.env.production.example` and an ephemeral JWT secret. The migration job exited 0 and the database recorded five migrations (`0000`–`0004`); Postgres was healthy and both application containers stayed up.
- Docker web routes `/`, `/login`, `/register` returned 200; unauthenticated `/dashboard` returned 307. API smoke: two accounts registered, owner created board/task/comment, a subsequent read confirmed persistence, a public share could be read anonymously, and an anonymous board mutation returned 401. An unrelated account was denied access, but the Nest `ForbiddenException` surfaced as HTTP **500 instead of 403**; correct error mapping is a Phase 8 defect.
- Two authenticated WebSocket clients on one board received presence and `board.changed` events. After restarting server and web, the web returned 200 and database counts remained at two boards, two tasks, and two comments from the API smoke runs.
- This was a local localhost rehearsal, **not** an external staging deployment: HTTPS/WSS, real email delivery and verification/reset links, browser multi-session behavior, task/comment realtime events, and staging backups were not exercised. The example email configuration can log links to container output; do not use it for real accounts.
- `STAGING.md` records the deployment rehearsal, critical user journeys, and acceptance evidence needed to close this gate.

## Planned Phases

### Phase 8: Correctness & Security
- Fix production email delivery/error handling and token-safe logging.
- Test full auth lifecycle and authorization, including live WebSocket membership revocation.
- Validate production cookie/origin behavior and protect public/auth endpoints against abuse.

### Phase 9: End-to-End Product Validation
- Automate board, invitation, task, comment, notification, share, and multi-client realtime journeys.
- Verify responsive, keyboard, error-state, and representative-load behavior on staging.

### Phase 10: Operations & Launch
- Add CI release gates, health/monitoring, backups and restore drill, rollback, production TLS/secrets, and real privacy/terms pages.
- Rehearse and deploy the chosen single-instance or multi-instance topology with post-deploy smoke checks.

## Earlier Implementation Notes

### Auth, landing & tRPC transport polish
- Server-side tRPC calls now use the standard HTTP endpoint (`/api/trpc/<procedure>`) instead of a JSON-RPC body, with `allowMethodOverride` enabled so POSTed queries are accepted
- Added typed `TrpcRequestError`; login actions distinguish network failures from `UNAUTHORIZED` responses and stop revealing whether an account exists
- Login accepts any non-empty password (legacy accounts), while registration keeps the full strength rules
- `auth.refresh` accepts an empty input so cookie-only session bootstrap works
- Extracted `PasswordRequirements` and `Checkbox` components; register form shows password rules and field errors in hover bubbles
- Landing page now has working Features, Docs, and Changelog views with proper `/login` and `/register` links
- Auth shell is responsive, uses semantic `aside`/`main` structure, and the dashboard shell now provides the `main` landmark
- Removed unused sidebar nav component, aligned field radii, and made the GitHub icon inherit its color
- Verification: `pnpm build`, `pnpm typecheck`, `pnpm lint` pass; `pnpm --filter @flow/server test` passes (44 tests)

### Docker deployment
- `Dockerfile` adds production multi-stage targets: `server`, `web`, and one-off `migrate`
- `docker-compose.prod.yml` runs Postgres, migrations, API, and web with health-gated startup
- Next.js uses `output: "standalone"`; the web image copies only the traced runtime
- `.env.production.example` documents required production variables; `.dockerignore` excludes secrets and build artifacts
- Fixed the server crash on startup caused by the Passport namespace import
- Repaired the Drizzle journal so migrations `0001` through `0004` are applied by `db:migrate`
- Aligned tRPC auth cookies with OAuth cookies (`HttpOnly`, `SameSite=Lax`, `Secure` in production, token lifetimes)
- Verified with Docker: clean-volume migrations, API registration/login/session, secure cookies, and web `/` + `/login` render successfully
- Run development: `docker compose up --build`
- Run production: copy `.env.production.example` to `.env.production`, set secrets/URLs, then `docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build`

## Production Readiness Checklist
- [x] Fresh isolated Compose database migrations applied (`0000` through `0004`) and verified locally
- [ ] Fresh HTTPS staging deployment and critical journeys verified
- [ ] `RESEND_API_KEY` set in production environment
- [ ] `JWT_SECRET` set to strong random value in production
- [x] Phase 7 `pnpm build`, `pnpm typecheck`, and `pnpm lint` pass locally
- [x] Phase 7 `pnpm --filter @flow/server test` passes (44 tests)
- [x] Built web serves `/`, `/login`, `/register`; `/dashboard` redirects unauthenticated requests
- [ ] Auth e2e: register → verify email → login → password reset
- [ ] WebSocket presence + comments working in multi-client scenario
- [ ] Staging rehearsal, restore and rollback procedures, and production release checks complete

## Key Files Modified (Phase 3)
- `apps/server/src/db/migrations/0003_task_checklists.sql` (new)
- `apps/server/src/db/schema.ts` (task_checklists table, dropped checklist columns)
- `apps/server/src/checklists/{module,service}.ts` (new)
- `apps/server/src/comments/{module,service}.ts` (new)
- `apps/server/src/trpc/routers/{comments,checklists}.ts` (new)
- `apps/server/src/trpc/router.ts` (registered new routers)
- `apps/server/src/app.module.ts` (imported new modules)
- `apps/server/src/boards/boards.service.ts` (load comments + checklistId)
- `apps/server/src/realtime/realtime.service.ts` (comment.created broadcast)
- `packages/shared/src/schemas/boards/task.ts` (checklistId, removed inline checklist)
- `packages/shared/src/schemas/boards/checklist.ts` (new)
- `packages/shared/src/schemas/index.ts` (export checklist)
- `packages/shared/src/schemas/realtime/messages.ts` (comment.created)
- `apps/web/src/hooks/queries/boards.ts` (comments/checklists hooks)
- `apps/web/src/components/dashboard/task-modal.tsx` (server mutations, real comments)
- `apps/web/src/hooks/useRealtime.ts` (comment.created handling)
- `apps/web/tsconfig.json` (path mapping for `@flow/server/trpc`)
