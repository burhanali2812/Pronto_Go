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
  - `.env.example` created (updated in Phase 3 with JWT and seed admin variables).

- Phase 2 (part 2) — database schema v1 (Phases 2–4 scope), approved by user:
  - Tables: users, addresses, service_categories, services, provider_profiles, provider_categories, verification_documents, workers, worker_skills.
  - Migration `20261210040819_init` applied to Supabase, with manual additions: email-or-phone CHECK, coverage radius CHECK (1–100 km), one-default-address partial unique index, RLS enabled (no policies) on all 9 app tables.
  - RLS enabled on `_prisma_migrations` via `prisma/sql/supabase-post-migrate.sql` (`npm run db:post-migrate`; cannot be a migration because the shadow DB lacks that table). Run once on any new database after migrating. Verified: RLS on 10/10 public tables.
  - Idempotent seed `prisma/seed.js` (`npm run db:seed`): 18 categories, 22 problem types (5 categories), dev admin from `SEED_ADMIN_*` env vars (never overwrites an existing account).

- Phase 2 (part 3) — category read API: `GET /api/categories` (public; active categories + problem types) via repository → service → controller.
- Phase 3 — Authentication and profiles (backend + frontend):
  - Backend: register customer / register provider (user + provider profile in one write), login by email or phone, logout, `GET /api/auth/me` (with provider/worker profile), `PATCH /api/users/me`, `POST /api/users/me/password`, customer addresses CRUD (`/api/addresses`, ownership-checked, one default, max 10), provider business profile (`GET/PATCH /api/providers/me`).
  - Security: bcrypt (12 rounds) with dummy-hash timing equalisation, HS256 JWT (≥32-char secret enforced at startup), httpOnly SameSite=Lax cookie (`pg_token`, Secure in production) + Bearer header for API clients, user reloaded from DB on every request (suspension/role changes apply immediately; token role ignored), `authorize(...roles)` middleware, Zod `.strict()` bodies (clients cannot send `role`/`verificationStatus`), auth rate limiter (20 / 15 min), Prisma P2002 → 409, generic login error message.
  - Workers and admins do not self-register (workers created by provider in Phase 4; admin seeded).
  - Frontend: AuthContext (session from `/auth/me`), Login, Register (customer/provider choice), role-based route guards, role homes (`/app`, `/provider`, `/worker`, `/admin`), shared Profile page (personal details, provider business details, change password), AppShell with desktop header nav + mobile bottom nav (only links to existing screens), UI primitives (Button, TextField, Alert, Card, Spinner), CategoryIcon (lucide).

- Phase 4 (part 1) — simplified sign-up, provider setup and OCR verification (user decisions 2026-12-10):
  - Sign-up reduced to 3 fields (full name, email-or-phone `contact`, password) + customer/provider choice. Provider business name moved to setup. After sign-up, providers go to `/provider/setup`.
  - Storage: Cloudinary for everything; verification images uploaded as `authenticated` (no public URL; verified public/unsigned URLs return 404/401). Files served only via `GET /api/documents/:id/file` (owner provider or admin).
  - Image pipeline: multer memory upload (5 MB, JPG/PNG/WebP) → sharp content check, min size, EXIF rotate, metadata strip, re-encode JPEG → Tesseract.js OCR (local, bundled English data) → Cloudinary.
  - Provider setup API: `PATCH /api/providers/me` (business name, categories, shop address + map location, radius 3/5/10/15/20/30 km), `POST /api/providers/me/documents/:type` (cnic-front, utility-bill), `POST /api/providers/me/verification` (name as on CNIC + CNIC number).
  - Checks: CNIC number exact (OCR confusion tolerant), name all words fuzzy (≥0.8, rn/m folding), bill address ≥70% of significant tokens with numbers exact; OCR confidence < 35 → UNREADABLE. All match → APPROVED (autoApproved); otherwise PENDING with per-check results. One CNIC per provider (unique + 409). Approved providers cannot change documents or verified address. Address/document change while PENDING resets submission.
  - Admin API: list providers by status (paginated), detail with full checks + OCR text + full CNIC, approve, reject/revoke with reason (sets provider offline).
  - Frontend: 3-field Register, provider setup wizard (Business step with Leaflet/OSM map picker, "use my current location", Nominatim reverse geocoding to prefill address; Verification step with photo upload + progress + preview, CNIC auto-format), result screen with check results, provider home setup progress card, admin home queue count, admin provider list (status tabs, pagination) and detail page (documents, OCR text, checks, approve/reject/revoke).
  - CLAUDE.md updated: §3 storage, §5 sign-up/setup, §11 storage, §18 OCR, Phase 5 list, env list, final delivery list.

- Phase 4 (part 2) — provider online/offline and worker management:
  - Provider online toggle `PATCH /api/providers/me/online` — only APPROVED providers can go online; offline always allowed; response includes available-worker count. Rejected/revoked providers are forced offline.
  - Worker management (all scoped to the signed-in provider; other providers get 404): list, create, detail, edit (name, phone, skills, experience), availability (AVAILABLE/OFFLINE only), deactivate (blocks login via user SUSPENDED + keeps history), reactivate, reset password.
  - Worker accounts: role WORKER, login by phone, one-time temporary password (4 letters + 4 digits, no look-alikes, crypto random) shown once to the provider; stored only as bcrypt hash. Phone must be unused (409).
  - Skills must be categories the business offers; provider with no services cannot add workers.
  - Availability rules: manual changes only between AVAILABLE and OFFLINE and only from those states (conditional update); RESERVED/ASSIGNED/BUSY are reserved for the marketplace workflow; deactivation refused while on a job.
  - Worker self-service: `PATCH /api/workers/me/availability`.
  - Frontend: provider "Workers" nav, workers list (status badges, available count, empty state), add-worker form (skill chips from business services) → login-details card with copy, worker detail (availability switch, edit, reset password with confirm, deactivate/reactivate), provider home online switch (disabled until verified, warns when no worker is available), worker home with one large "I am ready for jobs / Go off duty" button and "You have a job" state.

## In Progress
- Nothing in progress. Phase 4 complete pending commit. Full backend suite: 94/94 passed (7 files, ~12 min). Proxy smoke: provider signup → services → add worker → worker login with temp password → worker availability → online refused while unverified (403); new SPA routes 200.
- Waiting for user to replace `JWT_SECRET` (currently 14 chars; server refuses to start below 32).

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
- Migration `20261210044206_provider_verification_cloudinary_ocr`: `DocumentType` → (CNIC_FRONT, UTILITY_BILL); provider_profiles: business_name nullable, + cnic_number CHAR(13) UNIQUE with digits CHECK, cnic_name, verification_checks JSONB, auto_approved; verification_documents: Supabase columns replaced by Cloudinary columns (public_id UNIQUE, version, format, resource_type, delivery_type, bytes, width, height) + ocr_text, ocr_confidence, updated_at; UNIQUE(provider_id, type). Applied via `migrate diff` + `migrate deploy` (Prisma's interactive warning prompt is unavailable here; tables were empty).

## Integrations
- Supabase: PostgreSQL only (connection verified). Supabase Storage not used.
- Cloudinary: configured; private `authenticated` uploads, signed server-side fetch, delete. Verified with real upload.
- OCR: Tesseract.js 7 local with bundled English data (`@tesseract.js-data/eng`, best_int).
- Maps (frontend): Leaflet + OpenStreetMap tiles; Nominatim reverse geocoding on pin placement only (rate-limited client-side to ≤1 req/s).
- Firebase FCM: not configured.
- Socket.IO: not configured.
- Speech-to-text: not selected.

## Tests Executed
- Backend `npm test` (vitest + supertest): 4/4 passed — health OK, unknown route 404 JSON, malformed JSON 400, security headers.
- Manual: `GET /api/health/db` against Supabase → `{"database":"connected"}`.
- Frontend `npm run build`: succeeded.
- Manual: Vite dev proxy `/api/health` → backend OK; `/` serves ProntoGo page.
- Not yet done: browser viewport testing (Home page is a placeholder).
- DB verification after migration: 18 categories / 22 services / 1 user; RLS enabled on 9/9 app tables; inserting a user without email/phone rejected by `users_email_or_phone_check`.
- Seed re-run: idempotent (no duplicates, admin left unchanged).
- Backend tests re-run after migration: 4/4 passed.
- Phase 3 backend suite (`npm test`, real Supabase DB, test users auto-deleted): 44/44 passed — registration (customer/provider, bcrypt hash stored, cookie flags, email lower-casing, phone normalisation, duplicate 409, unknown fields rejected, email-or-phone required), login (email, phone, same 401 for wrong password/unknown user, suspended 403), JWT (missing, tampered, wrong key, expired, alg=none all 401; DB role overrides forged token role), cookie session, logout, profile update + duplicate email 409, password change, addresses (default handling, delete promotes default, cross-customer access 404, validation, provider 403), provider profile (update, cannot self-verify, customer 403), categories (18, ordered, problem types), phone normaliser unit tests.
- Frontend `npm run build`: succeeded.
- Manual smoke test through Vite proxy (temporary JWT secret): register → cookie → `/me` → categories → logout → `/me` 401. SPA routes return 200. Smoke user deleted afterwards.
- NOT done: browser/viewport testing of the new screens (no browser automation run yet).
- Phase 4 part 1 backend suite: 78/78 passed (6 files) — adds documentMatching unit tests (CNIC extraction incl. OCR confusions, name fuzzy match, address match, low-confidence handling) and verification flow tests with mocked Cloudinary + OCR (business validation, fake/tiny image rejection, OCR text hidden from provider, submit prerequisites, auto-approve, name mismatch → PENDING, blurry → UNREADABLE, PENDING reset on address change, duplicate CNIC 409, admin list/detail/approve/reject/revoke, document access: owner/admin 200, other provider 404, customer 403, guest 401). Suite takes ~9 min (remote DB).
- Real end-to-end smoke (actual Cloudinary + Tesseract, generated CNIC/bill images): uploads 201 (first ~10 s incl. OCR warm-up), all 3 checks MATCH → auto-approved, document proxy 200; direct Cloudinary URLs 404 (public) / 401 (authenticated, unsigned). Test files deleted from Cloudinary and test user deleted.
- Frontend build passes; proxy smoke: 3-field provider sign-up 201, setup progress returned, SPA routes 200.
- Phase 4 part 2 worker suite: 16/16 passed — worker creation + login with temp password + hashed storage, skills restricted to business services, phone validation/uniqueness 409, provider without services 400, customer 403, list scoping, cross-provider read/edit/toggle/deactivate/reset 404, skill replacement, worker and provider availability toggles, BUSY rejected, active-job (ASSIGNED) blocks manual changes and deactivation 409, provider blocked from worker endpoint 403, reset password, deactivation blocks login and existing sessions (403) and reactivation restores, online toggle (unverified 403, approved on/off, validation).
- NOT done: OCR accuracy on real phone photos of real CNICs/bills (only generated images tested); browser/viewport testing of setup wizard, map picker and admin pages.
- Supabase Data API exposure test: NOT verified — publishable key in `.env` rejected as "Invalid API key".

## Known Bugs / Limitations
- Dribbble reference inaccessible to automated fetch.
- Only 5 of 18 categories have problem types; remaining 13 need lists (admin category management in a later phase).
- `JWT_SECRET` in `.env` is 14 characters; backend will not start until it is replaced with ≥32 random characters.
- Password change does not invalidate other existing sessions (would need a token version / password-changed-at column).
- No "forgot password" flow yet (needs email/SMS provider).
- OCR accuracy on real phone photos is unverified; Tesseract is weaker than cloud OCR, so expect more PENDING (admin review) cases. Auto-approval risk (edited photos) accepted by user; mitigated by strict matching, CNIC uniqueness, stored evidence and admin revoke.
- Urdu-only utility bills will not match (English OCR data only).
- Admin is not notified of new PENDING submissions yet (notifications are Phase 11).
- Document URLs use the API origin; if frontend and API are deployed on different sites, cookie (SameSite=Lax) will not be sent with <img> requests — deploy same-site or revisit.
- Orphaned Cloudinary files possible if a DB write fails after upload deletion fails (logged).
- Worker temporary password is shown once; if lost, provider resets it. Workers are not forced to change it on first login.
- Removing a service from the business does not remove matching worker skills (eligibility will use the intersection).
- Address management has an API but no UI yet; UI comes with the Leaflet map picker (Phase 5 location selection).
- Backend tests are slow (~2 min) because they hit the remote Supabase database.
- `NEXT_PUBLIC_SUPABASE_*` variables in `.env` are unused (Supabase Storage dropped); safe to remove.

## Exact Next Task
- Responsive/browser testing pass of all screens built so far (needs a browser tool such as Playwright — user approval required), then Phase 5 — customer request input: Cloudinary signed uploads for problem images, text description, Urdu-capable speech-to-text + Roman Urdu transliteration (provider choice needed), location selection with saved addresses (reuse LocationPicker), search radius, preferred time, provider response window (5–30 min, default 10), review screen, submission.
- Required action: user approval; speech-to-text provider decision; user must replace `JWT_SECRET` (≥32 chars) to run the app.
