# ProntoGo Implementation Progress

_Last updated: 2026-12-10_

## Completed
- Phase 1 inspection (no code written yet):
  - Read CLAUDE.md.
  - Inspected ProntoGo repository: it contains only `CLAUDE.md`. No frontend, backend, schema, or git repo exists. Nothing existing to preserve.
  - Cloned customer prototype → `../references/customer-prototype` (read-only reference).
  - Cloned provider prototype → `../references/provider-prototype` (read-only reference).
  - Attempted Dribbble reference: fetch blocked (HTTP 202, empty body). Not inspected.

- Phase 2 (part 1) — project scaffolding:
  - Git repository initialised (`main`), `.gitignore` excludes `.env`, `node_modules`, `dist`, Firebase service-account files. Verified `.env` is ignored.
  - Backend scaffolded: Node 24 / Express 5.3, layered folders per CLAUDE.md §4, Zod-validated env loader (shared root `.env`), Prisma client singleton, helmet, CORS, rate limit, JSON 404 + centralised error handler, reusable `validate()` middleware, `httpError()` + `sendSuccess()` helpers, health endpoints.
  - Prisma 6.19.3 configured for Supabase (`DATABASE_URL` + `directUrl`). No models yet.
  - Frontend scaffolded: Vite 8, React 19.3 (JavaScript), React Router 8, Axios, Tailwind 4 with ProntoGo brand tokens, self-hosted Inter (`@fontsource-variable/inter`), PG logo + favicon, mobile-first Home + 404 pages, `/api` dev proxy.
  - `.env.example` created.

- Phase 2 (part 2) — database schema v1 (Phases 2–4 scope), approved by user:
  - Tables: users, addresses, service_categories, services, provider_profiles, provider_categories, verification_documents, workers, worker_skills.
  - Migration `20261210040819_init` applied to Supabase, with manual additions: email-or-phone CHECK, coverage radius CHECK (1–100 km), one-default-address partial unique index, RLS enabled (no policies) on all 9 app tables.
  - RLS enabled on `_prisma_migrations` via `prisma/sql/supabase-post-migrate.sql` (`npm run db:post-migrate`; cannot be a migration because the shadow DB lacks that table). Run once on any new database after migrating. Verified: RLS on 10/10 public tables.
  - Idempotent seed `prisma/seed.js` (`npm run db:seed`): 18 categories, 22 problem types (5 categories), dev admin from `SEED_ADMIN_*` env vars (never overwrites an existing account).

## In Progress
- Phase 2 (part 3) — repositories/services/controllers for categories, then Phase 3 authentication.

## Pending
- Phase 2 — Database and architecture (scaffold `backend/` + `frontend/`, Prisma, Supabase).
- Phase 3 — Authentication and profiles.
- Phase 4 — Provider verification and worker management.
- Phase 5 — Storage and customer request input (Cloudinary, Supabase Storage, voice, images).
- Phase 6 — Matching and broadcasting.
- Phase 7 — Provider request and offer management.
- Phase 8 — Customer offers and acceptance.
- Phase 9 — Job and worker workflow.
- Phase 10 — Variable pricing.
- Phase 11 — Realtime (Socket.IO) and Firebase notifications.
- Phase 12 — Shop Discovery.
- Phase 13 — Responsive UI and final audit.
- Phase 14 — Documentation and delivery.

## Reference Findings

### Both prototypes (Lovable)
- Stack: TypeScript, TanStack Start/Router, Tailwind v4, shadcn/ui (46 Radix components), lucide-react, sonner, zod, vitest.
- Frontend-only: all data is hard-coded demo state in a React reducer/context. No backend, auth, database, sockets, or uploads.
- ProntoGo target is **JavaScript + React Router**, so UI must be ported (TS → JS, TanStack routes → React Router), not copied wholesale.

### Customer prototype — reusable
- Screens: welcome/onboarding, home dashboard, services (category grid), multi-step request form, requests list, request detail (offers → confirmation → on-way → inspection/approval → completion → feedback), notifications, profile/addresses, shops list + shop detail + favourites, AI assistant (future feature).
- Category list (18) with icons and tone colours; problem-type lists for 5 categories.
- Shop filtering logic (search, category, radius, open-now, rating).

### Customer prototype — conflicts with CLAUDE.md (do NOT carry over)
- 30-second reservation timer and 180-second search pool → CLAUDE.md requires 59-second offer timer and 5–30 min response window.
- Initial radius 10 km (CLAUDE.md example starts at 5 km; make configurable).
- Hard-coded Islamabad demo shops with phone numbers, ratings, reviews → fake data, not allowed in production UI.
- Keyword-based `diagnose()` "AI" → rule-based text, must not be presented as AI diagnosis; AI is a future phase.
- Frontend clock is authoritative → backend must be authoritative.

### Provider prototype — reusable
- Screens: dashboard, services, incoming requests + detail, offers + detail, workers + worker detail, verification documents, notifications, profile, settings, penalties.
- Worker statuses match CLAUDE.md (Available/Reserved/Assigned/Busy/Offline).
- Flow already models: select worker → reserve → send offer within deadline → accept/reject/expire releases worker.

### Provider prototype — conflicts / out of scope
- 30-second reservation deadline hard-coded (make configurable, backend-enforced).
- Only 6 categories (differs from customer's 18) → needs a single shared category source in DB.
- Penalties module and simulated OCR are not in CLAUDE.md core scope → defer.
- Demo workers/requests/ratings → fake data.

### Design tokens observed
- Provider prototype: primary ≈ blue-600 `#2563EB`, hover ≈ blue-700 `#1D4ED8`, teal ≈ `#0F766E` → **matches CLAUDE.md brand colours**.
- Customer prototype: dark navy primary + mint brand accent, fonts DM Sans + Manrope, 8px radius → **differs from CLAUDE.md** (Inter, blue primary).
- Dribbble palette/typography: not yet inspected (blocked).

## Decisions Made
- Service categories: use the customer prototype's 18 categories as the single shared list (to be seeded in DB).
- Design: CLAUDE.md brand colours + Inter font.
- Git repository initialised in `prontogo/`.
- Single shared `.env` at `prontogo/` root (backend loads `../.env`; Vite `envDir: ".."`).
- Prisma pinned to 6.19.3 (latest stable 6.x; npm `latest` tag pointed to an 8.0 release candidate).

## Open Decisions (need user input)
1. Dribbble screenshots to inspect visual reference (optional).
2. `.env` uses `NEXT_PUBLIC_SUPABASE_*` names (Next.js convention). Not used yet; frontend should not need Supabase keys because storage goes through the backend. Rename/remove when Supabase Storage is configured (Phase 5).

## Files Changed
- `TODO.md`, `.gitignore`, `.env.example`.
- `backend/`: `package.json`, `vitest.config.js`, `prisma/schema.prisma`, `src/app.js`, `src/server.js`, `src/config/{env,prisma}.js`, `src/middleware/{errorHandler,validate}.js`, `src/utils/{httpError,response}.js`, `src/routes/{index,health.routes}.js`, `src/controllers/health.controller.js`, `src/repositories/health.repository.js`, `tests/health.test.js`.
- `frontend/`: `package.json`, `vite.config.js`, `index.html`, `public/favicon.svg`, `src/{main,router}.jsx`, `src/index.css`, `src/services/api.js`, `src/components/Logo.jsx`, `src/pages/{HomePage,NotFoundPage}.jsx`.
- `references/customer-prototype/`, `references/provider-prototype/` (cloned, outside project, reference only).

## Database Changes
- Migration `20261210040819_init` (see Completed). Indexes: users(role); addresses(user_id); service_categories(is_active, sort_order); provider_profiles(verification_status, is_online), (latitude, longitude); provider_categories(category_id); verification_documents(provider_id); workers(provider_id, is_active, status); worker_skills(category_id).
- Seed data: 18 categories, 22 services, 1 admin user.

## Integrations
- Supabase: PostgreSQL connection verified (`GET /api/health/db` → connected). Storage not configured.
- Cloudinary: not configured.
- Firebase FCM: not configured.
- Socket.IO: not configured.
- Speech-to-text: not selected.
- Maps: not configured.

## Tests Executed
- Backend `npm test` (vitest + supertest): 4/4 passed — health OK, unknown route 404 JSON, malformed JSON 400, security headers.
- Manual: `GET /api/health/db` against Supabase → `{"database":"connected"}`.
- Frontend `npm run build`: succeeded.
- Manual: Vite dev proxy `/api/health` → backend OK; `/` serves ProntoGo page.
- Not yet done: browser viewport testing (Home page is a placeholder).
- DB verification after migration: 18 categories / 22 services / 1 user; RLS enabled on 9/9 app tables; inserting a user without email/phone rejected by `users_email_or_phone_check`.
- Seed re-run: idempotent (no duplicates, admin left unchanged).
- Backend tests re-run after migration: 4/4 passed.
- Supabase Data API exposure test: NOT verified — publishable key in `.env` rejected as "Invalid API key".

## Known Bugs / Limitations
- Dribbble reference inaccessible to automated fetch.
- Only 5 of 18 categories have problem types; remaining 13 need lists (admin category management in a later phase).
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` rejected by Supabase Data API; check value when configuring Supabase Storage (Phase 5).

## Exact Next Task
- Phase 2, steps 6–9 → Phase 3: category read API (`GET /api/categories`) via repository → service → controller, then authentication (register/login, JWT, bcrypt, role middleware) with tests.
- Relevant files: `backend/src/{repositories,services,controllers,routes,validators,middleware}/`.
- Required action: user approval to proceed; `JWT_SECRET` must be added to `.env` before auth work.
