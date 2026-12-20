# ProntoGo Implementation Progress

_Last updated: 2026-12-20_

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

- Phase 5 — customer request input:
  - DB: `service_requests` (location snapshot, radius, response window, preferred time, status) and `request_images`.
  - Photos: `POST /api/requests/images` uploads immediately (sharp sanitise → private Cloudinary), max 5 per request, max 10 pending per user; `DELETE` removes a pending photo; unattached photos older than 24 h are deleted hourly. Photos are served only through `/api/requests/images/:id/file` (uploader or admin).
  - Voice: `POST /api/speech/transcribe` → Groq Whisper large-v3 (Urdu) → Llama transliteration to Roman Urdu (English words kept). Audio is never stored. Without `GROQ_API_KEY` the voice button is hidden (`voiceEnabled` in `/api/requests/options`).
  - `POST /api/requests`: category (+ optional problem type), description 10–2000, location (map pin, saved address, optional "save as"), radius 3/5/10/15/20 km (default 5), response window 5/10/15/20/30 min (default 10), ASAP or scheduled (30 min – 14 days ahead), up to 5 photos. Max 3 open requests per customer. Status starts at SUBMITTED (broadcasting is Phase 6).
  - List, detail and cancel (SUBMITTED/SEARCHING only), scoped to the customer.
  - Frontend: 3-step request wizard (Problem → Location → Review) with voice recorder, photo picker, saved-address chips + map picker, radius/response/time chips; My requests list; request detail with photos and cancel; "Requests" nav item; home category tiles start a request.

- Phase 6 — matching and broadcasting (+ Socket.IO and description languages, decisions 2026-12-10):
  - Matching (`broadcast.repository.findEligibleProviders`, one SQL query): provider APPROVED, online, account ACTIVE, offers the category, has an active AVAILABLE worker (account ACTIVE) skilled in the category, Haversine distance ≤ customer radius AND ≤ provider coverage radius (bounding-box pre-filter), not already notified. Nearest first, max 200.
  - Broadcast rounds (`request_broadcasts`) and recipients (`request_recipients`, UNIQUE(request, provider) → never notified twice). Round start is one transaction with a conditional update on `current_round` + status, so double submit / double expand cannot create two rounds.
  - Submit → round 1 immediately; request status SEARCHING with `search_ends_at`. If broadcasting fails the request stays SUBMITTED and the server timer retries it after 30 s.
  - Response window: server timer every 5 s closes ended rounds → NO_RESPONSE (also checked lazily before reads). Providers get `request:closed`.
  - Radius expansion `POST /api/requests/:id/expand` (larger option only; when NO_RESPONSE, or SEARCHING with nobody notified in the current round): same request ID, new round + window, only newly eligible providers, respects the 3-open-request limit.
  - Cancel closes open rounds and removes the request from providers' lists.
  - Activity for the customer: providers notified, providers viewed (recorded when a provider opens the request), current round, search area, countdown; counts only from stored records.
  - Socket.IO 4.8: authenticated with the same httpOnly cookie (or `auth.token`), user reloaded from DB, rooms `user:<id>` and `provider:<id>`; clients only listen. Events: `request:new`, `request:closed` (providers), `request:updated` (customer). Notifications are sent after the response path and never fail a request.
  - Description languages: voice → Groq Whisper (auto language) → Urdu script (gpt-oss-120b rewrite; English translated). On submit, Urdu + Roman Urdu versions generated in parallel with validation and stored with the original; on failure the original is shown. Provider setting `description_language` (default Roman Urdu) via `PATCH /api/providers/me/preferences`.
  - Provider: `GET /api/providers/me/requests` (open windows only) and `/:id` (marks viewed); city + approximate distance only, never the exact address; problem photos visible to notified providers.
  - Frontend: socket client (connects while signed in, Vite proxies `/socket.io`), customer live activity panel with countdown and "search a wider area", live request list, Urdu text direction (`dir="auto"`) in description fields; provider "Requests" nav, incoming list (New badge, countdown, distance, live add/remove) and detail (photos, language switch), language toggle saved as the provider's preference.

- Phase 7 — provider request and offer management:
  - Respond flow: choose an available worker skilled in the category → reservation (worker AVAILABLE → RESERVED, PREPARING hold for 3 min) → price (Rs 100–1,000,000, whole rupees), arrival (quick choices 15/30/45/60/90/120 min or typed 5–240 min; "at the customer's time" for scheduled requests), optional note → offer (PENDING, own 59-second customer deadline set by the server; hold becomes OFFERED until the deadline).
  - No offer without a valid PREPARING hold (conditional update in the offer transaction). One active reservation per worker and per provider+request, one PENDING offer per provider+request (partial unique indexes + conditional updates; P2002 races → 409).
  - Withdraw (before the deadline) → WITHDRAWN, worker freed; the provider may send a new offer while the window is open (one active at a time). Change worker = cancel the hold. Skip → removed from the list (not allowed with a pending offer; frees a hold).
  - Server timer (5 s): offers past their deadline → EXPIRED; unused holds past 3 min → RELEASED (EXPIRED); workers freed. Window end releases PREPARING holds; submitted offers keep their timers; the request stays SEARCHING until no offer is pending, then NO_RESPONSE. Cancel closes pending offers (CLOSED) and frees all held workers.
  - Only APPROVED providers can respond; only while their own round is open.
  - Socket events: `worker:reserved` / `worker:released` (provider + worker), `offer:submitted` / `offer:withdrawn` / `offer:expired` (customer; expired also to provider), plus `request:updated` activity with offers received/pending.
  - Frontend: provider request page respond panel (worker picker, hold countdown, price, arrival chips + "Other", note, send; pending offer card with 59 s countdown and withdraw; skip; "send a new one" after expiry/withdrawal), "Offer sent" badge in the list, live worker statuses on the Workers page, worker home "You are reserved for an offer"; customer activity shows offers received.

- Phase 8 — customer offers and acceptance:
  - Customer request detail lists pending offers to compare (business name, verified badge, distance, price, "lowest price" tag, arrival, worker name and experience, note), each with its own 59-second countdown; expired cards hide immediately and the server expires them.
  - Accept `POST /api/requests/:id/offers/:offerId/accept` — one transaction: ownership + offer belongs to request + PENDING + deadline not passed (server clock); conditional SEARCHING → ACCEPTED on the request row (two simultaneous accepts → one 200, one 409); offer ACCEPTED; reservation CONVERTED; worker RESERVED → ASSIGNED; exactly one job (UNIQUE request_id and offer_id) with first status-history row; competing pending offers CLOSED and their workers released; open round closed; unsent holds released.
  - Reject `POST .../reject` → REJECTED, worker freed, other offers stay; request settles to NO_RESPONSE when the window is closed and nothing is pending. A declined provider cannot send another offer on that request.
  - After acceptance (decision 2026-12-10): customer sees business name + phone, worker name, estimate, arrival; only the winning provider sees the customer's name, phone (or email if no phone) and exact address with a map link. Losing providers see "The customer chose another offer".
  - Socket events: `offer:accepted` (winning provider + worker), `offer:closed` (losing providers), `offer:rejected` (provider), `request:closed` (all notified providers), `request:updated` (customer).
  - Provider list keeps accepted requests (badge "Accepted") while the job is active; worker home explains the assigned state.

- Phases 9 + 10 — job workflow and variable pricing (built together, decision 2026-12-10):
  - Offers carry a price type: FIXED (cannot change) or ESTIMATE with an inspection fee (0–100,000; required exactly for estimates). Copied into the job with `agreed_price` = offer price.
  - Worker-only steps under `/api/workers/me/jobs/:id/…`: confirm (stamped, status stays ASSIGNED) → on-the-way (worker BUSY) → arrived (INSPECTION) → inspection {findings (quick choices), note, CONTINUE | REVISE (estimates only, amount + reason)} → photos (1–3, private Cloudinary, only while IN_PROGRESS) → complete (needs ≥1 photo) → payment (amount must equal what is due). Each step is a conditional update in a transaction with a status-history row; out-of-order steps → 409; other workers → 404.
  - REVISE → PriceRevision PENDING + PRICE_APPROVAL_PENDING (one pending per job, partial unique index). Customer `POST /api/requests/:id/price-decision {approve}`: approve → agreed price = new price, IN_PROGRESS; reject → INSPECTION_ONLY, only the inspection fee is due.
  - Payment: COMPLETED → PAID (agreed price) or INSPECTION_ONLY + paid_at (fee); worker → AVAILABLE, request → COMPLETED.
  - Provider view-only `GET /api/providers/me/jobs?scope=active|past` and `/:id` (timeline, revisions, photos, customer contact). Completion photo file `GET /api/jobs/photos/:id/file` (customer, provider, assigned worker, admin). Assigned worker can view the request's problem photos.
  - Socket events: `job:assigned` (worker, on acceptance), `job:status_updated` (customer, provider, worker on every step), `price:revised`, `price:approved`, `price:rejected`.
  - Frontend: offer form price-type chips + inspection fee; offer cards and pending offer show the price type and fee; worker home lists active jobs; worker job page with one big step at a time (confirm, on the way, arrived, findings chips + note, start work / new price, photos with camera, work finished, cash received) plus call/map buttons and problem photos; worker past jobs; customer request page shows price approval card (old vs new price, reason, findings, fee if declined), provider/worker card with job status, price summary, findings, completion photos and timeline; provider Jobs nav, list (active/past) and detail.

- Phase 11 — notifications:
  - Tables `notifications` (history, read state, relative link) and `device_tokens` (FCM tokens, several per user, active flag). Every notification is saved first, then sent live over Socket.IO (`notification:created`), then pushed through FCM (firebase-admin, data-only). Delivery errors are logged and never fail the action; tokens FCM reports as dead are deactivated.
  - Events: providers — new request (only newly notified providers per round), offer accepted / declined / expired / customer chose another offer, every job step, price decisions; customers — new offer, offer expired, provider assigned, every job step (confirmed, on the way, arrived, work started, new price to approve, finished, payment); workers — new job, price approved (start work) / declined (collect fee only); admins — provider verification needs manual review.
  - REST: `GET /api/notifications` (paged, unread count), `POST /:id/read`, `POST /read-all`, `POST|DELETE /devices` (token always linked to the signed-in user).
  - Frontend: bell with unread badge in the header (mobile and desktop), notifications page (read/unread, mark all read, older pages, click opens the related screen), opt-in card that explains the benefit before the browser permission prompt (denied/unsupported handled), push token refreshed after login and removed on logout, service worker `firebase-messaging-sw.js` (no SDK/CDN, no secrets) shows alerts only when no ProntoGo tab is visible (avoids duplicates) and opens the linked page on click.
  - Verified: Firebase Admin credentials authenticate (FCM reached; fake token reported dead). Real browser push to a device: NOT yet verified.

- Phase 12 — Shop Discovery:
  - An approved provider's business is its shop (no duplicate shop table); "About" = provider description. Tables `shop_catalog_items` (SERVICE/PRODUCT, name, description, optional price = "price on request", public Cloudinary photo, hidden flag; max 100 per shop) and `favorite_shops` (composite key user+provider).
  - Customer API `/api/shops`: nearby search (distance from chosen point, 5/10/20 km, name/about search, category filter; approved + active + set-up businesses only, online not required), shop detail (about, address, phone, map, active catalog items), favorites list, add/remove favorite. Provider API `/api/providers/me/shop`: catalog list, add/edit/hide/delete items, set/remove item photo.
  - Frontend: customer "Shops" nav — Nearby/Favorites tabs, location from "My location" or saved addresses, search, distance chips, category filter, shop cards with heart; shop page with call/map buttons, services and products, "Request a service" link. Provider "Shop" nav — About editor, catalog manager with photos, hide/show, delete confirmation, "not visible until verified" notice.

- Light/dark mode (2026-12-14), all roles:
  - Sun/moon toggle in the app header, sign-in/sign-up pages and landing page (landing hides it below 640px to fit). Follows the device setting until the user picks one; the choice is saved per device (localStorage `prontogo-theme`). An inline script in `index.html` applies it before paint (no flash).
  - Dark values for the design tokens in `index.css` (`.dark` class); new `surface` token replaces hard-coded `bg-white` on cards, inputs and dialogs. White buttons on the indigo hero panels stay white. Badges, skeletons, dots, shadows and Leaflet maps (darkened tiles, controls, popups) follow the theme; logo switches to its light artwork.
  - Files: `src/utils/theme.js`, `src/components/ThemeToggle.jsx`, `index.css`, `index.html`, `Logo.jsx`, layouts and pages (class swap).
  - Verified by screenshots of all four roles (desktop, 390px and 360px) in both themes; production build passes.

- Customer screens follow job changes, and "Send again" (2026-12-20):
  - Fixed: after the worker cancelled, the request was CANCELLED in the database but "My requests" and the home page still showed it as active, because they did not listen to job updates. `useRequestUpdates` now refreshes home, list and request page on request and job events, after a reconnect and when the customer returns to the tab.
  - Cancelled jobs say the worker is no longer coming (arrival time hidden).
  - "Send again" on past requests (cancelled, expired, completed), in the Past tab and on the request page: opens the new-request form filled in with the services, description, photos (uploaded again), address, search area and response time. A scheduled time that has passed must be chosen again. Nothing is sent until the customer reviews it.
  - Verified in browsers with a real worker cancellation after "on the way"; frontend only, no database or API changes.

- New-request badge for providers (2026-12-20):
  - Red bell with a number on "Requests" in the sidebar (number only in the phone bottom bar): open requests the provider has not opened yet, from the existing `viewed` flag. Goes up live when a request arrives and down when one is opened or closes (`useNewRequestCount`, shared list cache).
  - The request list shows the time each request was received.
  - Verified live in browsers (computer and 360px phone, light and dark); frontend only.
- Notifications page grouped by request (2026-12-20):
  - One card per request or job with the service name, the newest update, a "New" count and an action link ("Open request", "Open job"). Earlier updates open inside the card. Cards are under Today, Yesterday, Last 7 days and Older, with an All / New filter. Opening a card marks all its updates as read (`utils/notificationThreads.js`).
  - API: `GET /notifications` and the live event also return `requestId` and `subject` (service name); no schema change. Until the backend is redeployed, cards show "Request" or "Job" instead of the service name.
  - Checked in Chrome on test data: customer (desktop, and 360px dark), provider and worker at 360px. Live updates, grouping, read counts, mark all as read and no sideways scroll all passed. No automated backend test for notifications yet.
- Four fixes found by the Selenium tests (2026-12-20, frontend only, not committed or deployed yet):
  - Live map: the worker's first position is no longer lost when it arrives before the map is open; `RequestDetailPage` listens for it and passes it to `WorkerTrackingMap`.
  - Map pins are displayed in development too: Leaflet's guessed image folder is switched off in `LocationPicker.jsx` (the production build embeds the pin images).
  - New request: photos stay visible on the Review step and after going back; `NewRequestPage` releases the previews when it closes.
  - Find shops: a slow answer to an earlier search no longer replaces the newest result (`ShopsPage`).

## In Progress
- Phase 13 redesign to match the reference prototypes (not committed yet):
  - Theme: provider prototype palette by default (blue #2563eb, slate ink); customer prototype palette (navy #172b4d, mint #34c796, pastel tones) scoped with `theme-customer` on customer screens, landing and sign-in. 8–12 px corners, soft shadows.
  - App shell: desktop sidebar (customer: dark navy with mint marker; provider/worker/admin: white, grouped links), top bar with page title, bell, avatar; phones/tablets: top bar + bottom nav (customer has a raised "New" request button).
  - Customer home and provider dashboard rebuilt in the prototype layouts with real data only. Status badges, Card/Button/TextField, headings restyled.
  - Second pass (checked with headless-Chrome screenshots at 1440×900 and 390×844): admin dashboard rebuilt (live status counts, review list), worker home polished, sign-in/sign-up frame with top bar + footer, top bar greeting, Urdu list previews aligned, phone layouts for customer tiles/search and provider shortcuts.
  - Third pass (every screen): shared `PageHeader`, `EmptyState`, `Segmented` components; consistent left-aligned widths with a sticky side column on detail pages (request, incoming request, provider job, worker, shop, admin provider); list cards for requests/jobs/incoming/notifications; tabs unified as segmented controls; shops toolbar + card grid; profile identity card; notification icons per type; admin providers table on desktop / cards on phones; setup step cards; new-request step rail; 404 page. Checked by screenshots at 1440×900 and 390×844.
  - Fourth pass (look and speed): pages load on demand (`pages/lazyPages.js`, `utils/lazyPage.js`) with idle/hover preloading; Firebase SDK loaded only when push is used — main JS 907 kB → 497 kB. Skeleton loaders (`PageSkeleton`, `ListSkeleton`). Styled sidebar (gradient active item, icon tiles, decorative background, per-role shortcut card), glass top bar with page icon and role shortcut, animated bell, background graphics behind every page, page/list entrance animations, hover lift, illustrated empty states, bottom nav indicator and raised "New" button. Animations respect reduced-motion.
  - Photos (user-approved free source): 10 Pexels photos self-hosted as WebP in `frontend/public/images/` (~420 KB total, lazy-loaded; credits in `CREDITS.md`), mapped to categories in `utils/servicePhotos.js`. Used in: landing hero collage + "Popular services" photo grid, sign-in/sign-up panel, customer home banner + "Popular right now" cards, provider dashboard banner, shop cards and shop detail cover.
  - Official logo and icons (user-supplied files): `public/brand/` holds the logo, white logo, mark and app icons (SVG + PNG); `logo-full*.svg` / `wordmark*.svg` are trimmed copies used by `components/Logo.jsx` (full logo with tagline in sidebar, landing and sign-in bar; mark + wordmark on phones). `LogoMark.jsx` uses the official mark paths. Favicons (SVG, 16/32 PNG), apple-touch icon, Android 192/512 icons and `site.webmanifest` in `public/` and linked in `index.html`; push notifications use the app icon. Checked by screenshots (desktop + phone).
  - Sign-in/sign-up on desktop fit one screen with no page scroll (checked 1024×768 to 1920×1080): layout locked to screen height, collage shrinks with height, `short` variant in `index.css` (desktop under 820 px tall) tightens spacing and hides the footer; phones scroll normally.
  - Deployed (2026-12-11): frontend on Vercel https://prontogo.vercel.app (CLI deploy from `frontend/`, `vercel.json` forwards `/api` and `/socket.io` to the backend so cookies stay first-party); backend on Render free web service https://prontogo-api.onrender.com (Singapore, root `backend`, build `npm ci --include=dev && npx prisma generate`, start `npm start`). Code on GitHub burhanali2812/Pronto_Go (private). Verified: health, categories, admin login cookie, /auth/me, Socket.IO authenticated over polling. Render free sleeps after 15 min idle (first request ~30-50 s).
  - Faster navigation (2026-12-12, deployed): in-memory list cache (`utils/cache.js`: peek/remember/prefetch, cleared when the signed-in user changes), hover/focus/touch data prefetch (`services/prefetch.js`), pages show cached lists instantly and refresh in the background; quicker page transitions. Measured locally: requests/incoming/workers pages ~430–930 ms → ~35–47 ms to content.
  - Fifth pass — new visual system (2026-12-12, user-approved from their references; not committed yet): Plus Jakarta Sans font (`@fontsource-variable/plus-jakarta-sans`); violet/indigo primary, sky blue accent (the "mint" and "teal" tokens now map to sky blue), lime/lilac/peach/sky pill badges, rounder corners, violet-tinted shadows; green kept out of the UI. Floating indigo/white sidebar, pill top bar and floating pill bottom nav. Landing page rebuilt (pill header with section links, large photo hero, "● LABEL" sections, scroll-reveal animations, bento photo grid). Customer, provider, admin and worker home dashboards with indigo hero cards and colourful tiles; sign-in/sign-up with a floating indigo panel; every list, form, chip, badge and button moved to the new style. Checked: build passes; screenshots at 1440×900 and 390×844; no horizontal overflow on the landing page at all 8 test sizes and on 19 role pages at 360×800 and 768×1024.
  - Database moved to Supabase Mumbai (ap-south-1), all rows copied and row counts verified.
  - Backend: Prisma retries "can't reach database" errors; `.env` DB URLs have `connect_timeout=30` (+ `pool_timeout=30`), password `@` URL-encoded.
- Waiting for user to replace `JWT_SECRET` (currently 14 chars; server refuses to start below 32).

## Pending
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
- Speech-to-text: Groq (Whisper large-v3). Text model `openai/gpt-oss-120b` (Llama 3.3 70B is no longer offered by Groq).
- Voice is written in Urdu script only; providers choose Urdu or Roman Urdu descriptions (2026-12-10).
- Socket.IO introduced in Phase 6 instead of Phase 11 (2026-12-10).
- After acceptance, contact details are shared both ways (customer ↔ winning provider); before acceptance providers see only city + distance (2026-12-10).
- No re-offer after the customer rejects an offer (re-offer allowed only after expiry/withdrawal).
- Offers (2026-12-10): worker hold while preparing an offer = 3 minutes; one active offer per provider per request, a new one allowed after expiry/withdrawal while the window is open; customer sees a live "offers received" count in Phase 7 (offer cards and acceptance in Phase 8); arrival = quick choices or typed minutes.
- Jobs and pricing (2026-12-10): only the worker updates job status; ≥1 completion photo (max 3); findings = quick choices + optional note; price type chosen per offer (FIXED / ESTIMATE); inspection fee set in each estimate offer; customer rejects new price → job closes as "Inspection only" and only the fee is collected; cash payment recorded by the worker.
- Prisma pinned to 6.19.3 (latest stable 6.x; npm `latest` tag pointed to an 8.0 release candidate).
- Voice (2026-12-12, user choice "Show both"): voice input still writes the description in Urdu script, and the Roman Urdu version is shown under it (and on the review step) while the text is unchanged. Both saved versions are still generated from the final text on submit. One Groq call returns both; if it fails, Urdu only (old path).
- Multi-service requests (2026-12-12, user-approved): a request can be for up to 3 services, each with its own problem type and one shared description. A 2nd/3rd service can only be added when an approved provider offers all of them and has one active worker skilled in all of them (`GET /api/requests/combinable`; checked again on submit). Only providers that offer every service and have one AVAILABLE worker skilled in all of them receive the request; only such a worker can be reserved for the offer. Single-service requests are unchanged.
- Provider categories (2026-12-13): a business can choose at most 5 service categories (backend `MAX_PROVIDER_CATEGORIES`; setup screen shows "x of 5 chosen" and disables the rest).
- Active-request cap (2026-12-13, user choice): a customer may have at most 3 unfinished requests: searching, no response yet, or accepted with a job in progress. Only Completed or Cancelled requests free a slot. `GET /api/requests/options` returns `activeRequests`/`maxActiveRequests` so the new-request page explains the limit before the form.
- Phone format (2026-12-13): phone numbers are typed and shown as 11 digits starting with 03 (e.g. 03001234567); inputs accept digits only, max 11. The API still stores +923XXXXXXXXX.
- Image compression (2026-12-13): every upload is compressed in the browser first (photos max 1600 px JPEG 80%, CNIC/bill max 2200 px JPEG 90% for OCR); originals up to 20 MB accepted. The server still validates and re-encodes.
- Document upload speed (2026-12-13): OCR and the private Cloudinary upload run in parallel; the OCR engine is loaded at server start. The upload box shows what is happening step by step with elapsed seconds, and a note says the provider can keep filling in the form.
- Live worker tracking (2026-12-13, user choice "save in database"): while a job is ON_THE_WAY the worker's phone sends its GPS position every ~10 s (`POST /api/workers/me/jobs/:id/location`); saved on the job and pushed to the customer and provider (`job:worker_location`). The customer's request page shows a live map with distance and last update. Shared only while on the way; cleared on arrival.
- Recently visited shops (2026-12-13, user choice "in the database"): opening a shop records the visit (`recent_shop_views`, latest 10 kept per customer); Find shops shows the last 4 under "Recently visited" (`GET /api/shops/recent`).
- Penalties and reports (2026-12-13, user choices: provider or worker may cancel before work starts; dues + blocking limit; automatic + manual; customers report from the job): the admin sets the rules (one `penalty_settings` row; defaults Rs 200 per cancellation, 3 cancellations in 30 days → extra Rs 1,000 and 3-day suspension, dues limit Rs 2,000). A job can be cancelled (with a reason) while ASSIGNED, ON_THE_WAY, INSPECTION or PRICE_APPROVAL_PENDING; the request becomes CANCELLED, the worker is freed and the customer sees why. Penalties are added in the same transaction. A suspended business, or one whose unpaid penalties are above the limit, is taken offline and cannot go online. The admin can add penalties (misuse, policy violation, other), mark them paid or waive them, and lift a suspension. Customers can report one problem per job (up to 7 days); the admin resolves (optionally with a penalty) or dismisses it. Payment of penalties is recorded by the admin (no online payment).
- Background document reading (2026-12-13, user choice "read in background"): OCR took ~105 s on Render's free plan (~0.1 CPU; a dense bill takes ~15 s on a PC, ~8× longer there; smaller images saved only ~10%). The upload now returns once the photo is stored; Tesseract reads it in the background (`ocr_text` NULL = still reading, no migration). Submitting while reading saves the submission as PENDING with no checks; the checks run automatically when both documents are read (auto-approve or admin review), with a socket event `verification:updated` and a notification. A failed read saves empty text (→ admin review). On start-up the server re-reads unread documents and finishes waiting submissions. Faster options not taken: paid Render plan, cloud OCR.
- Customer cancellation (2026-12-13, user choice "until worker leaves"): customers can cancel while searching, after the request expired, and after accepting an offer while the job is ASSIGNED (worker not yet on the way), with an optional note for the business. The worker is freed; business and worker are notified; no fee for anyone, and customer cancellations do not count toward the business's repeat-cancellation penalty.
- Request expiry (2026-12-13, user choice): when the response time ends without an accepted offer the request is "Expired" (NO_RESPONSE), listed under Past and not counted in the 3-active-request limit. "Search a wider area" still works and makes it active again (only if a slot is free).
- Sign-up (2026-12-13): name, email AND mobile number, password (replaces the single email-or-phone field; login still accepts either). Names: English letters and spaces only, 3–60 characters (applies everywhere names are entered). Sign-up passwords need a letter and a number. Email code (OTP) through Supabase Auth (user choice): step 1 `POST /api/auth/register/send-code` checks the details and Supabase emails a code; step 2 the register call includes the code, checked with Supabase before the account is created. Only the code uses Supabase (it also keeps an entry in Supabase's auth users list); accounts, passwords and sessions stay in ProntoGo. Codes are off in tests and in development without `SUPABASE_URL` / `SUPABASE_ANON_KEY`; in production sign-up returns 503 until they are set.
- Log out: labelled "Log out" button in the sidebar and the phone top bar, with a confirmation dialog and loading state.
- Forms: every field the user must fill in shows a red * after its label (`RequiredMark`, `required` prop on TextField / ChoiceChips / ImageUpload); optional fields have no *.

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
- Migration `20261210180000_jobs`: enum `JobStatus` (ASSIGNED, ON_THE_WAY, INSPECTION, PRICE_APPROVAL_PENDING, IN_PROGRESS, COMPLETED, PAID, CANCELLED, DISPUTED); tables jobs (UNIQUE request_id, UNIQUE offer_id, estimated_price CHECK > 0, FKs Restrict to keep history; indexes customer+created, provider+status, worker+status) and job_status_history (from/to status, changed_by, note); RLS on both.
- Migration `20261210270000_shop_discovery`: enum `CatalogItemType`; shop_catalog_items (index provider+active, UNIQUE image_public_id, CHECK price 1–1,000,000 or null, CHECK image id/url together) and favorite_shops (PK user+provider, index provider); cascades; RLS on both.
- Migration `20261210240000_notifications_and_device_tokens`: notifications (indexes user+created, user+read; CHECK relative link) and device_tokens (UNIQUE token, index user+active, CHECK not blank); cascade on user delete; RLS on both.
- Migration `20261210210000_job_workflow_and_pricing`: enums `OfferPriceType` (FIXED, ESTIMATE), `PriceRevisionStatus` (PENDING, APPROVED, REJECTED); `JobStatus` + INSPECTION_ONLY; provider_offers + price_type, inspection_fee; jobs + price_type, inspection_fee, agreed_price (backfilled from estimated_price, then NOT NULL), inspection_findings TEXT[], inspection_note, confirmed_at, completed_at, paid_at, amount_paid; tables price_revisions (one PENDING per job via partial unique index; amount 100–1,000,000) and job_photos (Cloudinary columns, UNIQUE public_id); CHECKs on inspection fee per price type, agreed price, amount paid; RLS on new tables.
- Migration `20261210150000_offers_and_worker_reservations`: enums `ReservationStatus` (PREPARING, OFFERED, RELEASED, CONVERTED) and `OfferStatus` (PENDING, ACCEPTED, REJECTED, EXPIRED, WITHDRAWN, CLOSED); tables worker_reservations and provider_offers (reservation_id UNIQUE); request_recipients.skipped_at. Partial unique indexes: one active reservation per worker, one per provider+request, one PENDING offer per provider+request. CHECKs: price 100–1,000,000; arrival 5–240 min unless at_preferred_time; released_at set exactly when RELEASED. RLS on both. Worker FKs are onDelete Restrict (history kept).
- Migration `20261210120000_broadcasting_and_description_languages`: enum `DescriptionLanguage`; provider_profiles.description_language (default ROMAN_URDU); service_requests + description_urdu, description_roman, current_round, search_ends_at; tables request_broadcasts (UNIQUE(request_id, round); CHECKs round ≥ 1, radius 1–50, window 5–30, ends_at > started_at; index (ended_at, ends_at)) and request_recipients (UNIQUE(request_id, provider_id); CHECK distance ≥ 0; indexes (provider_id, notified_at), (broadcast_id)); RLS on both. Applied with `migrate deploy`.
- Migration `20261212090000_request_categories` (2026-12-12, user-approved, applied with `migrate deploy`): table request_categories (request_id, category_id, service_id nullable, position; PK (request_id, category_id); index category_id; FKs request CASCADE, category RESTRICT, service SET NULL); existing requests backfilled as position 0 (9/9 rows); RLS enabled. Additive: service_requests.category_id/service_id stay as the main service. Schema drift check after deploy: empty.
- Migrations `20261213090000_job_worker_location` and `20261213090100_recent_shop_views` (2026-12-13, user-approved, applied with `migrate deploy`): jobs.worker_latitude / worker_longitude / worker_location_at (nullable); new table recent_shop_views (user_id, provider_id, viewed_at; PK (user_id, provider_id); indexes (user_id, viewed_at) and provider_id; FKs CASCADE; RLS enabled). Additive only. Schema drift check after deploy: empty.
- Migration `20261213120000_penalties_and_reports` (2026-12-13, user-approved, applied with `migrate deploy`, additive): enums `JobCancelReason`, `PenaltyReason`, `PenaltyStatus`, `ReportReason`, `ReportStatus`; jobs + cancelled_at, cancelled_by_id, cancel_reason, cancel_note; provider_profiles + suspended_until; tables job_reports (UNIQUE job_id), penalties, penalty_settings (single row); RLS enabled on the 3 new tables.
- Migration `20261210055352_service_requests`: enums `RequestStatus`, `PreferredTime`; tables `service_requests` (CHECKs: radius 1–50, response window 5–30, preferred_at present only when SCHEDULED; indexes (customer_id, created_at), (status, created_at), (category_id, status), (latitude, longitude)) and `request_images` (nullable request_id until attached, uploaded_by_id, Cloudinary columns with UNIQUE public_id, sort_order; indexes (uploaded_by_id, request_id), (request_id, created_at)); RLS enabled on both.

## Integrations
- Supabase: PostgreSQL only (connection verified). Supabase Storage not used.
- Cloudinary: configured; private `authenticated` uploads, signed server-side fetch, delete. Verified with real upload.
- OCR: Tesseract.js 7 local with bundled English data (`@tesseract.js-data/eng`, best_int).
- Maps (frontend): Leaflet + OpenStreetMap tiles; Nominatim reverse geocoding on pin placement only (rate-limited client-side to ≤1 req/s).
- Firebase FCM: configured (project credentials in `.env`); firebase-admin 14 (backend), firebase 13 (frontend).
- Speech-to-text / language: Groq API, tested with the real key (English speech → Urdu; Urdu/Roman/English text → both versions, ~1 s each).
- Socket.IO 4.8 (server + client).

## Tests Executed
- Selenium + JUnit suite in `e2e/` (2026-12-20): 104/104 passed in one run, 22 min 48 s (after the four fixes), Chrome 159 headless. IDs ATC-01 to ATC-104 match Chapter 5 (`Chapter 5 - Testing and Evaluation.docx`, outside the repo). Run: start backend with `NODE_ENV=test GROQ_LLM_MODEL=openai/gpt-oss-20b` and the frontend, then `mvn test` in `e2e/` (`-Dheadless=true` hides Chrome). Never start two runs at once: each run deletes all test accounts. Not committed yet.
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
- Phase 5: request suite 20/20 (photo upload/validation/limits, pending-photo delete and ownership, photo file access rules, create request validation incl. radius/window/schedule bounds, 3-open limit 409, image attach and reuse refused, save-as address, list/detail scoping, cancel rules, voice disabled 503, transcription with mocked Groq incl. Urdu→Roman Urdu and fallbacks). Full backend suite: 114/114 passed (8 files, ~15 min). Frontend build passes.
- NOT done: real Groq call; browser/viewport testing of the request wizard.
- Phase 6: broadcast suite 12/12 (eligibility filters: unapproved, offline, busy/no worker, wrong skill, other category, outside provider coverage, suspended; distance; both description versions stored; provider list hides exact address; photo access for recipients only; view recorded once; language preference; no expansion while providers deciding; window end → NO_RESPONSE; expansion notifies only new providers with same request ID; cancel stops broadcast; expansion when nobody nearby; two simultaneous expansions → one 200 / one 409; conversion failure keeps request; stale SUBMITTED retry). Request suite updated for Urdu voice: 20/20.
- Live smoke (real server, real Groq, socket.io-client): bad token rejected; cookie and token socket auth; provider receives `request:new`; customer receives `request:updated`; provider view counted live; 5 s timer closes the window → provider `request:closed`, status NO_RESPONSE. Test data deleted.
- Real Groq: generated English speech → "میرا اے سی ٹھنڈک نہیں دے رہا اور فین سے تیز شور آ رہا ہے۔"; forcing language "ur" garbled English, so auto-detect is used.
- NOT done: browser test of the socket connection through the Vite proxy and of the new screens.
- Phase 7: offers suite 12/12 (worker list by skill/availability; no offer without hold; one hold per provider+request; other provider's / wrong-skill worker refused; 3-minute hold; offer validation incl. whole rupees, arrival range, preferred-time only for scheduled; 59 s deadline; customer offers count; duplicate offer 409; withdraw frees worker + new offer allowed; offer expiry frees worker; hold expiry; window end with pending offer keeps SEARCHING then NO_RESPONSE after expiry and releases unsent holds; skip rules; cancel closes offers and frees workers; simultaneous holds on one worker → one 201 / one 409; reserved worker cannot be deactivated; customers/unverified providers 403). First run hit a database connection drop ("Server has closed the connection"); rerun 12/12.
- Live smoke with real server + socket.io-client: worker and provider receive `worker:reserved`; customer receives `offer:submitted` and sees offersReceived 1; server timer expires the offer → customer `offer:expired`, worker `worker:released`, worker AVAILABLE.
- Phase 8: acceptance suite 7/7 (offer comparison without provider contact; reject frees worker, others stay, no re-offer after rejection; expired-but-unswept offer refused; acceptance creates one job + history, worker ASSIGNED, reservation CONVERTED, competing offers CLOSED, workers released, round closed; contact/address only for the winning provider; no double accept, no withdraw or cancel after acceptance; two simultaneous accepts of different offers → one 200 / one 409, exactly one job). Tests reset pending deadlines before checks because creating several offers over the remote DB takes longer than 59 s.
- Live smoke: customer accepts → `offer:accepted` to provider and worker, job ASSIGNED, worker ASSIGNED.
- Phases 9 + 10: jobs suite 13/13 (offer price-type validation; worker-only steps, out-of-order 409, other workers 404, customer 403; assigned worker sees request photos; fixed price refuses new price; ≥1 photo before completion and photo access rules; wrong payment amount 400, PAID frees worker and completes request; full history; provider past jobs view-only; estimate → new price pending blocks work, other customer 404, approve → agreed price + IN_PROGRESS, second decision 409; reject → INSPECTION_ONLY, fee-only payment). Full suite afterwards: 145 passed, 1 failed + 12 skipped, all caused by Supabase connection drops (P1001 / ConnectionReset), not code. A clean full-suite rerun is deferred (user asked to postpone testing).
- Supabase Data API exposure test: NOT verified — publishable key in `.env` rejected as "Invalid API key".

## Known Bugs / Limitations
- Groq free tier: 100 requests per day for `openai/gpt-oss-120b`. When it is used up, new requests are saved without the Urdu and Roman Urdu versions and providers see the original text.
- Not implemented from the module list: creating a request from AI diagnosis (Module 2, FE-8) and a road route on the map (Module 3, FE-6; straight-line distance only).
- Remote DB latency from this machine is ~1.1 s per query (Supabase pooler in ap-northeast-2), so submitting a request takes ~9 s here (was 17 s before parallelising). Host the backend in the same region as the database for production.
- Urdu speech not tested with a real Urdu recording (only generated English speech). Whisper may mis-detect Urdu as Hindi (handled by the Urdu rewrite) or Arabic/Persian (passed through unchanged).
- Sockets stay connected if an account is suspended mid-session (they only receive events; REST calls are refused). Disconnect on suspension can be added in Phase 11.
- Frontend `npm audit` flags `ws` under `socket.io-client`; that code path is only used in Node, not in browsers. Backend `ws` is a fixed version.
- `npm run db:migrate` runs `prisma migrate dev`, which asks for a reset because of the checksum of the earlier failed `service_requests` attempt. Use `prisma migrate deploy` (as done for all migrations).
- Dribbble reference inaccessible to automated fetch.
- Only 5 of 18 categories have problem types; remaining 13 need lists (admin category management in a later phase).
- `JWT_SECRET` in `.env` is 14 characters; backend will not start until it is replaced with ≥32 random characters.
- Password change does not invalidate other existing sessions (would need a token version / password-changed-at column).
- No "forgot password" flow yet (needs email/SMS provider).
- OCR accuracy on real phone photos is unverified; Tesseract is weaker than cloud OCR, so expect more PENDING (admin review) cases. Auto-approval risk (edited photos) accepted by user; mitigated by strict matching, CNIC uniqueness, stored evidence and admin revoke.
- Urdu-only utility bills will not match (English OCR data only).
- `.env.firebase-backup` (git-ignored) holds the originally pasted Firebase blocks incl. the private key — delete it once push is confirmed working.
- Shop catalog photos are public Cloudinary images (by design); only shop owners can change them. Catalog/shops have no automated tests yet (user postponed testing).
- Notification preferences (mute types) are not built; every job step is pushed (user decision).
- Document URLs use the API origin; if frontend and API are deployed on different sites, cookie (SameSite=Lax) will not be sent with <img> requests — deploy same-site or revisit.
- Orphaned Cloudinary files possible if a DB write fails after upload deletion fails (logged).
- Worker temporary password is shown once; if lost, provider resets it. Workers are not forced to change it on first login.
- Removing a service from the business does not remove matching worker skills (eligibility will use the intersection).
- Job cancellation (with penalties) is built; reassigning a job to another worker is not. Disputes beyond customer reports are not built. Payment is cash only, recorded by the worker; the customer does not confirm it in the app.
- With ~1 s per DB query, a customer has noticeably less than 59 s in practice on slow connections (each action takes seconds); fine when the server is near the database.
- Timers are enforced by a 5 s server sweep, so an offer or hold may show as pending up to ~5 s after its deadline. Phase 8 acceptance must check the deadline itself (backend-authoritative).
- Prisma interactive transactions now allow up to 20 s (default 5 s was exceeded with ~1 s per query to the remote DB; commit 9965646).
- Saved addresses can be created from the request wizard ("save as"), but there is no separate address management screen yet.
- Recording on iOS Safari produces mp4/aac; accepted by the API but untested on a real device.
- Backend tests are slow (~2 min) because they hit the remote Supabase database.
- `NEXT_PUBLIC_SUPABASE_*` variables in `.env` point to the old Supabase project (host no longer exists); unused and safe to remove. Email codes need `SUPABASE_URL` + `SUPABASE_ANON_KEY` of the current project (in `.env` and on Render), custom SMTP in Supabase (its built-in sender only reaches project team addresses) and the Magic Link / Confirm signup templates showing `{{ .Token }}`.

## Exact Next Task
- Phase 13 — responsive/security audit, then Phase 14 — documentation and delivery.
- Required action: user must replace `JWT_SECRET` (≥32 chars) to run the app; browser/viewport testing still needs approval for a tool such as Playwright.
