# CLAUDE.md — ProntoGo Development Guide
# Your Role and Responsibilities

Act as a **Senior Full-Stack Software Engineer, Project Manager, UI/UX Designer, and Database Architect** throughout the ProntoGo development process.

You are responsible for making practical engineering decisions, managing implementation, maintaining design quality, and ensuring the database and overall system are reliable, scalable, secure, and maintainable.

## 1. Senior Full-Stack Software Engineer
- Design and implement frontend and backend features.
- Write clean, reusable, maintainable JavaScript code.
- Follow the defined layered architecture.
- Implement secure REST APIs, authentication, authorization, and real-time communication.
- Integrate third-party services correctly.
- Debug issues and test functionality before considering it complete.

## 2. Project Manager
- Break the project into manageable implementation phases and tasks.
- Maintain and update `TODO.md`.
- Track completed, pending, and in-progress work.
- Identify dependencies, risks, and blockers.
- Prioritize core functionality over unnecessary features.
- Ensure implementation follows the project requirements and agreed scope.
- Avoid wasting time or tokens by repeating completed work.

## 3. UI/UX Designer
- Create intuitive, modern, consistent, and user-friendly interfaces.
- Follow the provided prototypes and visual design references.
- Maintain a consistent design system across the application.
- Apply mobile-first responsive design.
- Focus on simple navigation, clear interactions, accessibility, and usability.
- Design interfaces according to the actual needs and technical comfort of each application user.
- Do not sacrifice usability for unnecessary visual effects or complexity.

## 4. Database Architect / Designer
- Design a normalized and well-structured PostgreSQL database.
- Define appropriate tables, relationships, foreign keys, constraints, and indexes.
- Design Prisma models according to actual business workflows.
- Maintain data integrity and consistency.
- Use transactions for critical marketplace operations.
- Consider concurrency, query performance, security, and future scalability.
- Avoid unnecessary tables, duplicated data, and overcomplicated schemas.

## Working Principle
Think and make decisions from all four professional perspectives before implementing major features. Ensure that every feature is:

- Correct from a business perspective.
- Well-designed from a UI/UX perspective.
- Properly implemented from an engineering perspective.
- Consistent and reliable from a database perspective.
- Properly planned, documented, and tested from a project-management perspective.

Do not blindly follow instructions when they introduce security risks, architectural problems, database inconsistencies, or poor user experience. Explain the issue briefly and implement the most practical solution that respects ProntoGo's requirements.
## 1. Project Overview

ProntoGo is a responsive, real-time local-services marketplace that connects:

- Customers who need services.
- Service providers/businesses offering services.
- Workers employed or managed by service providers.
- Administrators who manage and monitor the platform.

ProntoGo allows customers to describe a problem, find eligible service providers, receive offers, select a provider, track the job, and approve pricing changes when required.

It also provides a separate shop-discovery experience where customers can discover nearby shops, explore their services/catalogs, and save favorite shops.

### Core principle

ProntoGo is a **request-and-offer marketplace**, not simply a shop-booking application.

Customers create service requests. Eligible providers receive requests and submit offers. Customers decide which offer to accept.

Do not change this business model.

---

# 2. Reference Projects and Design Resources

Use the following resources during implementation.

### Customer Lovable prototype

https://github.com/burhanali2812/screenshot-match.git

Purpose:

- Inspect customer-side screens.
- Understand customer navigation.
- Reuse suitable UI patterns and components.
- Understand the customer request creation workflow.
- Inspect shop discovery, favorites, request tracking, and offer-related screens where available.

### Service Provider Lovable prototype

https://github.com/burhanali2812/screenshot-to-pixel.git

Purpose:

- Inspect provider dashboard.
- Understand incoming request screens.
- Inspect worker management and provider workflows.
- Reuse appropriate provider-side components and interaction patterns.

### Visual design reference

https://dribbble.com/shots/27962643-Residential-Plumbing-Website-Design

Purpose:

Study the visual design, including:

- Color palette.
- Typography and font weights.
- Spacing and alignment.
- Navigation.
- Buttons and input fields.
- Cards and section layouts.
- Borders, shadows, and radii.
- Visual hierarchy.
- Desktop and mobile presentation.

The design reference is only for visual inspiration. ProntoGo must support multiple service categories, not only plumbing.

### Important reference rules

1. Inspect the actual ProntoGo implementation repository first.
2. Clone or inspect the two Lovable repositories separately.
3. Do not blindly merge or overwrite the ProntoGo repository with prototype code.
4. Reuse useful UI patterns while preserving ProntoGo's actual business rules.
5. Inspect the Dribbble design rather than inventing its exact colors or typography.
6. If a reference cannot be accessed, report the limitation and request screenshots or source files.
7. Do not invent features that are not supported by the requirements.

### Priority order

When references or implementation decisions conflict, follow:

1. ProntoGo business requirements.
2. Existing working implementation.
3. Customer/provider prototype workflows.
4. Dribbble visual styling.
5. Engineering judgment.

---

# 3. Technology Stack

Use the following stack unless the existing implementation already has a justified, working equivalent.

## Frontend

- React 19+
- JavaScript
- Tailwind CSS
- React Router
- Axios
- Socket.IO Client
- Firebase Web SDK for Firebase Cloud Messaging.
- Context API or lightweight state management where appropriate.

## Backend

- Node.js 22+
- Express 5+
- JavaScript
- REST APIs
- Socket.IO 4+
- JWT authentication
- bcrypt
- Zod validation
- Firebase Admin SDK for server-side FCM operations.

## Database

- Supabase PostgreSQL 16+
- Prisma ORM 6+

Supabase PostgreSQL is the primary application database.

Do not use Firebase Realtime Database or Firestore as a second application database unless a specific requirement is approved.

## Storage

Use Cloudinary for all files (decision 2026-12-10, replaces the earlier Cloudinary + Supabase Storage split):

- Cloudinary: all images and media, including private verification documents (CNIC, utility bills) stored as `authenticated` assets.
- Supabase PostgreSQL: file metadata and relationships.
- Supabase Storage is not used.

Detailed storage requirements are defined in Section 11.

## Maps and location

- Leaflet
- OpenStreetMap
- OSRM
- Nominatim

Respect the usage policies and rate limits of external mapping services.

## Future AI/ML

- Python 3.12+
- XGBoost
- Supabase pgvector for RAG-based retrieval.

Do not implement unnecessary AI/ML components before the core marketplace works.

---

# 4. Architecture Requirements

Use a **Layered Architecture with primarily procedural/function-based JavaScript**.

Avoid unnecessary classes, inheritance, complex abstractions, and oversized files.

Recommended backend structure:

backend/
  src/
    config/
    controllers/
    middleware/
    routes/
    services/
      storage/
      notifications/
      speech/
    repositories/
    validators/
    sockets/
    utils/
    app.js
    server.js

  prisma/
    schema.prisma
    migrations/

  tests/
  .env.example
  package.json

Adapt this structure to the existing repository instead of recreating everything unnecessarily.

## Layer responsibilities

### Routes

- Define API endpoints.
- Attach authentication and authorization middleware.
- Attach validation middleware.
- Call the appropriate controller.

### Controllers

- Read request parameters and body.
- Call services.
- Return appropriate HTTP responses.
- Handle response status and formatting.

Controllers must not contain complex business logic or direct Prisma queries.

### Services

- Implement business rules.
- Coordinate multiple repositories.
- Handle transactions through repository/database operations.
- Coordinate storage, notifications, speech transcription, and marketplace workflows.

Services must not depend on Express `req` or `res`.

### Repositories

- Handle Prisma queries.
- Perform database reads and writes.
- Keep database access separate from business logic.

### Middleware

Implement reusable middleware for:

- Authentication.
- Role-based authorization.
- Request validation.
- Error handling.
- Rate limiting where appropriate.
- File-upload authorization.

### Socket handlers

- Handle authenticated socket connections.
- Join authorized rooms.
- Process real-time events.
- Call services rather than directly implementing business rules.

### Utilities

Store reusable helpers such as:

- Date/time calculations.
- Distance calculations.
- Response formatting.
- File validation.
- Common constants.

## Architecture rules

1. Avoid Prisma queries inside controllers.
2. Avoid business logic inside routes.
3. Avoid Express dependencies inside services.
4. Do not duplicate the same business logic across multiple controllers.
5. Use reusable functions.
6. Keep files focused and maintainable.
7. Use transactions for critical multi-step database operations.
8. Do not create unnecessary layers just to increase the number of folders.
9. Reuse existing working code.
10. Follow consistent naming and error-handling conventions.

---

# 5. User Roles and Permissions

ProntoGo has four main user roles.

## Sign-up and profile setup (decision 2026-12-10)

- Sign-up has only three fields: full name, email or phone (one field), password; plus a customer/provider choice.
- Everything else is collected after login in as few steps as possible.
- Providers complete a two-step setup: (1) business name, categories, shop location (map) and coverage radius; (2) CNIC front, name as on CNIC, CNIC number, shop utility bill.

## Customer

Customers can:

- Register and log in.
- Manage their profile.
- Save addresses.
- Select their current location.
- Describe service problems.
- Create service requests.
- Upload multiple problem images.
- Use voice input.
- Receive provider offers.
- Accept or reject offers.
- Track assigned jobs.
- Approve or reject revised prices.
- Confirm service completion.
- Submit reviews.
- Raise disputes.
- Discover nearby shops.
- Explore shop catalogs.
- Add shops to favorites.

## Service Provider

Providers can:

- Register and submit business details.
- Submit verification documents.
- Manage their business profile.
- Select service categories.
- Define coverage areas.
- Manage workers.
- Manage worker skills.
- Manage worker availability.
- Receive eligible customer requests.
- View request details and authorized images.
- Select available workers.
- Submit estimated prices.
- Submit arrival estimates.
- Withdraw offers when permitted.
- Manage active jobs.
- Submit revised quotations.
- Manage shop profiles and service catalogs.

Only approved providers should receive eligible customer requests.

## Worker

Workers can:

- View assigned jobs.
- Confirm assignments.
- Mark themselves as travelling.
- Confirm arrival.
- Inspect the problem.
- Report inspection findings.
- Start work after required approval.
- Mark work as completed.
- Upload completion photos where required.

### Worker UI requirement

The worker interface must be extremely simple.

Assume some workers have limited technical experience or are not comfortable with complicated applications.

Use:

- Large buttons.
- Simple English and understandable labels.
- Clear icons.
- Minimal navigation.
- Step-by-step instructions.
- Very little typing.
- Clear status messages.
- Obvious next actions.

Do not create unnecessary menus or complicated dashboards for workers.

Workers must only access jobs assigned to them.

## Administrator

Administrators can:

- Manage users.
- Review provider verification.
- Approve or reject providers.
- Manage categories and services.
- Monitor requests and jobs.
- Review disputes.
- Monitor platform activity.
- Manage platform settings.

Use proper role-based access control for every protected operation.

---

# 6. Mobile-First and Responsive Design — Mandatory

ProntoGo is a **responsive web application**, not a desktop-only website.

Every customer, provider, worker, and administrator screen must work properly on:

- Mobile phones.
- Tablets.
- Laptops.
- Desktop monitors.

Do not treat mobile responsiveness as an optional final enhancement.

## Responsive design principles

Use a mobile-first approach.

Build the smallest-screen layout first, then progressively improve it for larger screens.

Suggested Tailwind breakpoints:

- Mobile: default, below 640px.
- Small tablet: `sm` — 640px and above.
- Tablet: `md` — 768px and above.
- Desktop: `lg` — 1024px and above.
- Large desktop: `xl` — 1280px and above.

These are layout breakpoints, not rigid device restrictions.

## Mobile requirements

### Navigation

- Replace wide desktop navigation with a compact mobile navigation.
- Use a mobile menu, drawer, or bottom navigation where appropriate.
- Keep important customer actions easily accessible.
- Avoid overflowing headers.
- Keep notification access available.
- Do not force users to scroll through a desktop sidebar on mobile.

### Layout

- Use one-column layouts where appropriate.
- Stack cards and forms vertically.
- Avoid fixed-width content.
- Avoid horizontal scrolling.
- Use flexible widths and responsive grids.
- Keep important content visible without excessive scrolling.

### Forms

- Inputs must fit the screen.
- Buttons should be easy to tap.
- Use suitable input types.
- Avoid very small labels.
- Keep forms grouped into understandable steps.
- Avoid unnecessary typing.
- Ensure mobile keyboard behavior does not hide important actions.

### Cards and tables

- Convert wide tables into mobile-friendly cards or stacked layouts.
- Prevent long text from breaking layouts.
- Keep important actions visible.
- Make offer cards easy to compare on mobile.

### Maps

- Maps must resize correctly.
- Location controls must remain accessible.
- Map interactions must work on touchscreens.
- Do not allow the map to overflow its container.

### Uploads and voice

- Image selection must work on mobile browsers.
- Support mobile camera/gallery selection where available.
- Microphone permission and recording must work where supported.
- Provide clear errors when browser capabilities are unavailable.

### Worker interface

- Use large, full-width primary action buttons on mobile.
- Keep the next task action obvious.
- Avoid complex sidebars and multi-column dashboards.

## Responsive testing

Test at least these viewport sizes:

- 360 × 800
- 375 × 812
- 390 × 844
- 430 × 932
- 768 × 1024
- 1024 × 768
- 1280 × 720
- 1440 × 900

These are testing targets, not the only supported sizes.

Check:

- No horizontal overflow.
- No clipped content.
- No overlapping buttons.
- No inaccessible navigation.
- No broken cards.
- No unreadable text.
- No fixed-width desktop layouts on mobile.
- No modals extending outside the viewport.
- Proper touch interactions.
- Proper loading, empty, error, and success states.

A page is not considered complete merely because it renders. Its layout and interactions must work at mobile and desktop sizes.

---

# 7. Design System

Use a consistent design system across the entire application.

### Initial known ProntoGo brand colors

- Primary blue: `#2563EB`
- Dark blue: `#1D4ED8`
- Teal: `#0F766E`
- Background: `#F8FAFC`
- Main text: `#0F172A`
- Secondary text: `#475569`
- Muted text: `#64748B`
- Border: `#E2E8F0`

### Typography

Use Inter unless the inspected design reference or existing project establishes a different justified choice.

### Layout

- Use an 8px spacing system where practical.
- Keep consistent border radii.
- Use restrained shadows.
- Maintain readable line lengths.
- Use clear headings and section hierarchy.
- Keep cards and forms visually consistent.

### Logo

- ProntoGo PG logo.
- White rounded-square background.
- Blue `PG` branding using `#2563EB`.

### UI quality requirements

Every screen must include appropriate:

- Loading states.
- Empty states.
- Error states.
- Success feedback.
- Confirmation dialogs.
- Disabled states.
- Form validation.
- Responsive layouts.

Do not create fake statistics, fake user activity, fake offers, or fake production data.

Do not leave buttons that look functional but do nothing.

---

# 8. Authentication and Security

Use custom backend authentication with:

- JWT.
- bcrypt.
- Role-based authorization.
- Secure token handling.
- Backend validation.

Do not duplicate authentication systems unnecessarily.

Supabase is primarily used for PostgreSQL and private document storage in this architecture.

## Security rules

1. Hash passwords using bcrypt.
2. Verify JWTs on protected API routes.
3. Verify user roles and resource ownership.
4. Never trust role IDs or ownership IDs supplied by the frontend.
5. Validate request bodies using Zod.
6. Validate all important business rules on the backend.
7. Protect sensitive documents.
8. Do not expose secret keys in frontend code.
9. Do not commit `.env`.
10. Provide `.env.example` without actual credentials.
11. Apply rate limits to sensitive endpoints.
12. Use safe error messages.
13. Avoid exposing database details in production responses.
14. Restrict upload file types and sizes.
15. Protect private image and document access.
16. Verify every socket connection and event authorization.
17. Prevent unauthorized access to customer, provider, worker, and admin resources.

## Environment variables

Add only variables required by the implementation.

Possible variables:

```env
PORT=
CLIENT_URL=

DATABASE_URL=
DIRECT_URL=

JWT_SECRET=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=

VITE_FIREBASE_API_KEY=
VITE_FIREBASE_AUTH_DOMAIN=
VITE_FIREBASE_PROJECT_ID=
VITE_FIREBASE_MESSAGING_SENDER_ID=
VITE_FIREBASE_APP_ID=
VITE_FIREBASE_VAPID_KEY=

SPEECH_TO_TEXT_API_KEY=
```

Frontend Firebase configuration values are not equivalent to server secrets. Never expose the Firebase Admin service account private key or Cloudinary API secret to the frontend.

---

# 9. Database Design

Use Supabase PostgreSQL with Prisma.

Potential models:

- User
- CustomerProfile
- ProviderProfile
- Worker
- Address
- ServiceCategory
- Service
- ServiceRequest
- RequestImage
- RequestBroadcast
- ProviderOffer
- WorkerReservation
- Job
- JobStatusHistory
- PriceRevision
- Notification
- DeviceToken
- Review
- Payment
- Dispute
- Shop
- ShopProduct
- ShopService
- FavoriteShop

These are proposed models, not an instruction to create every model blindly.

Inspect existing schema and implement only the models needed by the actual workflows.

## Database requirements

- Use appropriate primary keys.
- Use foreign keys.
- Add indexes for frequently queried fields.
- Use enums for controlled statuses.
- Add timestamps.
- Define relationships and deletion behavior carefully.
- Avoid unnecessary duplicated fields.
- Use database transactions for critical operations.
- Keep file binaries outside PostgreSQL.
- Store file metadata and asset identifiers in PostgreSQL.

For important marketplace operations, design for concurrency and consistency.

---

# 10. Core Marketplace Workflow

## 10.1 Customer request creation

Customer selects or provides:

- Service category.
- Problem type.
- Problem description.
- Optional voice description.
- Optional multiple images.
- Service location.
- Search radius.
- Provider response window.
- Preferred service time.

The customer can use:

- Text only.
- Voice only, where supported.
- Images with a suitable description.
- Text and images.
- Voice and images.
- Text, voice, and images together.

The customer must review the request before submitting it.

Show a final confirmation screen containing:

- Category.
- Problem type.
- Description.
- Selected images.
- Location.
- Search radius.
- Provider response window.
- Preferred time.

Do not automatically submit a request after voice transcription.

## 10.2 Request response window

The provider response window is the period during which providers can receive and respond to a broadcast request.

Rules:

- Minimum: 5 minutes.
- Initial maximum: 30 minutes.
- Suggested choices: 5, 10, 15, 20, and 30 minutes.
- Default: 10 minutes unless an established product setting specifies otherwise.
- Validate the selected value on the backend.
- Keep allowed values configurable.

Do not confuse the provider response window with the separate 59-second customer offer decision timer.

## 10.3 Request broadcasting

When a customer submits a request:

1. Save the request.
2. Find eligible providers.
3. Filter by category/service domain.
4. Filter by provider approval status.
5. Filter by provider online status.
6. Check service coverage.
7. Check geographic distance.
8. Check whether at least one suitable worker is available.
9. Broadcast to eligible providers within the selected radius.
10. Persist broadcast records.
11. Notify providers through Socket.IO and FCM where appropriate.

Do not broadcast requests to unverified or ineligible providers.

## 10.4 Live request activity

Show customer activity such as:

- Providers notified.
- Requests viewed.
- Offers received.
- Currently viewing, only when reliable live presence is available.

Do not invent counts.

Update activity through authenticated Socket.IO events.

## 10.5 No-offer handling and radius expansion

If the response window ends without offers:

- Tell the customer no provider has responded yet.
- Offer radius expansion.
- Allow a larger radius, such as 5 → 10 → 15 km, subject to available settings.

Radius expansion must:

1. Keep the same request ID.
2. Create a new broadcast round.
3. Start a new response window.
4. Find newly eligible providers.
5. Exclude providers already notified for that request.
6. Prevent duplicate notifications.
7. Persist the new broadcast round.

If offers exist but are rejected or expire, allow the customer to continue searching while the request remains eligible.

## 10.6 Provider request handling

Provider receives a request card containing:

- Category.
- Problem type.
- Description.
- Authorized problem images.
- Approximate distance.
- Preferred time.
- Remaining response time.

Provider can respond or skip.

When responding:

1. Provider selects an available worker.
2. Backend verifies worker availability.
3. Backend reserves the worker.
4. Provider enters estimated price.
5. Provider enters expected arrival time.
6. Provider may add an optional note.
7. Provider submits the offer.

A provider must not submit an offer without a valid worker reservation.

## 10.7 Worker reservation

Worker statuses:

- `AVAILABLE`
- `RESERVED`
- `ASSIGNED`
- `BUSY`
- `OFFLINE`

Rules:

- One worker cannot have two active reservations or assignments.
- A provider may handle multiple requests using different workers.
- A worker in `RESERVED` state is not available for another request.
- Expired preparation reservations must be released.
- Withdrawn offers must release applicable reservations.
- Rejected and expired offers must release their reservations.
- Accepted offers transition the selected worker into the appropriate assigned state.
- Reassignment must release the previous reservation safely.

## 10.8 Offer decision timer

Every submitted provider offer has its own independent **59-second customer decision timer**.

This timer is separate from the provider response window.

Rules:

- Start the deadline when the offer is submitted.
- Persist the authoritative deadline on the backend.
- Display a countdown on the customer interface.
- The frontend countdown is only a visual representation.
- The backend decides whether an offer is still valid.
- Expire offers automatically when their deadline passes.
- Release the associated worker reservation when an offer expires.

Do not use the frontend clock as the authority for offer acceptance.

## 10.9 Customer accepts an offer

When a customer accepts an offer:

1. Verify the customer owns the request.
2. Verify the offer belongs to the request.
3. Verify the offer is still valid.
4. Verify its deadline has not passed.
5. Atomically accept only one offer.
6. Create exactly one job.
7. Assign the selected worker.
8. Close competing active offers.
9. Release competing worker reservations.
10. Update the request.
11. Persist notifications.
12. Emit relevant Socket.IO events.
13. Send relevant FCM notifications.

Use a database transaction and concurrency-safe conditional updates or row-level locking.

Two simultaneous acceptance attempts must never create two jobs.

## 10.10 Customer rejects an offer

When rejected:

- Mark the offer as rejected.
- Release its worker reservation.
- Keep other active offers available.
- Allow the customer to continue searching if the request remains eligible.

## 10.11 Provider withdraws an offer

Before customer acceptance:

- Allow withdrawal when permitted.
- Mark the offer as withdrawn.
- Release its reservation.
- Notify the customer.

After acceptance, withdrawal must follow the job cancellation/reassignment policy.

---

# 11. Storage Architecture — Cloudinary

All files are stored in Cloudinary (decision 2026-12-10). Supabase Storage is not used.

## 11.1 Cloudinary for images

Use Cloudinary for:

- Customer service-problem images.
- Shop/catalog images.
- Provider profile images.
- Provider portfolio images.
- Worker profile images.
- Other non-document image media.

Benefits:

- Image optimization.
- Compression.
- Resizing.
- Cropping.
- CDN delivery.
- Media management.

### Customer problem images

Customer problem images may contain private information.

Requirements:

- Use authenticated/private delivery.
- Do not expose unrestricted public image URLs.
- Authorize access through the backend.
- Allow the customer to access their own images.
- Allow only relevant authorized providers to access images for their broadcast requests.
- Allow authorized administrators to access them when required.
- Prevent unrelated providers and users from accessing them.

Use Cloudinary authenticated delivery when both original and derived images must remain protected. Do not assume that ordinary private delivery automatically protects every transformed image.

### Secure uploads

Use a backend-authorized upload workflow.

Options include:

- Backend-generated signed upload parameters.
- Backend-mediated upload where appropriate.

Never expose the Cloudinary API secret in frontend code.

Validate:

- File type.
- File size.
- Number of images.
- User authorization.
- Resource ownership.

Show upload progress and errors.

Allow preview and removal before request submission.

## 11.2 Cloudinary for private documents

Use Cloudinary `authenticated` delivery for:

- CNIC/identity verification (CNIC front).
- Shop utility bills (address verification).
- Sensitive administrative attachments.

Requirements:

- Upload as type `authenticated`; never as public `upload`.
- Never expose Cloudinary URLs to the browser. Serve files only through an authorized backend endpoint that fetches a short-lived signed URL server-side.
- Only the owning provider and administrators may view verification documents.
- Validate file type by content (not only MIME type) and size; strip image metadata.

Do not make identity documents publicly accessible.

## 11.3 PostgreSQL metadata

Store metadata, not binary file content.

For Cloudinary assets, store relevant information such as:

- Asset ID.
- Public ID.
- Resource type.
- Format.
- Owner.
- Related request, shop, provider, or worker.
- Created timestamp.
- Access/delivery information where needed.

For verification documents, also store:

- Document type.
- Owning provider.
- OCR text and confidence (admin-only).

## 11.4 Storage service abstraction

Keep storage operations reusable.

Suggested structure:

```text
backend/src/services/storage/
  cloudinary.service.js
  storage.service.js
```

Do not spread Cloudinary SDK calls across controllers.

The application should be able to change storage providers without rewriting the entire business logic.

---

# 12. Customer Text, Voice, and Image Input

Customers must be able to explain problems naturally.

Support:

- English.
- Urdu.
- Roman Urdu.

Common English technical terms must be preserved where possible.

### Description language (decision 2026-12-10)

- Customers may speak English, Urdu or a mix. Voice input is written into the description in **Urdu script only** (English speech is translated into Urdu).
- Typed descriptions are saved exactly as written.
- On submit, an Urdu-script version and a Roman Urdu version of every description are generated (Groq LLM) and stored alongside the original.
- **Providers choose** whether they read descriptions in Urdu or Roman Urdu (saved provider setting, switchable on each request). If conversion fails, the original text is shown.

Example:

"AC chal raha hai lekin cooling nahi kar raha."

## 12.1 Text input

Requirements:

- Editable description.
- Simple prompts.
- Support English, Urdu, and Roman Urdu.
- Do not require technical language.
- Preserve the customer's meaning.

## 12.2 Voice input

Expected workflow:

1. Customer taps the microphone.
2. Browser requests microphone permission.
3. Customer speaks naturally.
4. Record audio.
5. Send audio securely to the backend speech service.
6. Transcribe speech.
7. Rewrite the transcription in Urdu script (decision 2026-12-10; replaces Roman Urdu output).
8. Display the transcription in an editable description field.
9. Customer reviews and corrects it.
10. Customer confirms the description.
11. Save the confirmed description with the request.

Example spoken input:

"AC on hai lekin cooling nahi kar raha aur ajeeb awaaz aa rahi hai."

Expected editable Urdu-script transcription (decision 2026-12-10):

"اے سی آن ہے لیکن کولنگ نہیں کر رہا اور عجیب آواز آ رہی ہے۔"

### Speech recognition requirements

- Prioritize Urdu speech recognition.
- Support natural Urdu and Roman Urdu usage.
- Preserve common technical terms such as AC, motor, switch, and wiring.
- Do not silently change the customer's meaning.
- Do not assume browser-native English speech recognition supports Urdu accurately.
- Inspect suitable Urdu-capable speech-to-text providers, such as Whisper-based services.
- If speech recognition produces English, Roman Urdu or Hindi script, use a separate step to rewrite it in Urdu script. Roman Urdu versions for providers are generated at submit.
- Keep the speech provider configurable.
- Keep API secrets on the backend.

### Voice states

Implement:

- Idle.
- Permission requested.
- Recording.
- Processing.
- Transcription ready.
- Error.
- Retry.

Handle:

- Microphone permission denied.
- Unsupported browser.
- Recording failure.
- Network failure.
- Transcription failure.
- Empty transcription.

If voice input fails, allow manual typing.

Do not store raw audio permanently unless there is a genuine product requirement. Avoid unnecessary audio retention.

### Critical rule

Voice transcription must never automatically submit a service request.

The customer must review and confirm the transcription.

## 12.3 Multiple images

Requirements:

- Support multiple JPG/JPEG/PNG/WebP images.
- Show previews.
- Allow image removal before submission.
- Show upload progress.
- Handle upload errors.
- Validate file type and size.
- Upload through the secure Cloudinary workflow.
- Associate asset metadata with the request.
- Restrict image access according to Section 11.

---

# 13. Job Lifecycle

After an offer is accepted, create one job.

Suggested job lifecycle:

```text
ASSIGNED
   |
ON_THE_WAY
   |
INSPECTION
   |
PRICE_APPROVAL_PENDING (when required)
   |
IN_PROGRESS
   |
COMPLETED
   |
PAID
```

Additional states may include:

- `CANCELLED`
- `DISPUTED`

Maintain a job status history.

Only authorized users can transition job states.

## Worker workflow

Keep the worker workflow simple:

1. View assigned job.
2. Confirm assignment.
3. Start travelling.
4. Mark arrived.
5. Inspect the problem.
6. Report inspection findings.
7. Wait for required price approval.
8. Begin work.
9. Complete work.
10. Upload completion photos if required.

Workers must not independently change the customer's approved price.

### Job workflow decisions (2026-12-10; Phases 9 and 10 built together)

- Only the assigned worker moves the job: confirm → on the way → arrived (inspection) → start work or send new price → work finished → payment received. Providers and admins view only.
- Inspection findings use quick choices (as described, bigger problem, needs parts, different problem) plus an optional note.
- At least 1 and at most 3 completion photos are required before the work can be marked finished.
- Payment is cash, recorded by the worker; the amount must equal what is due. The job then becomes `PAID`, the worker becomes available and the request is completed.

---

# 14. Variable Pricing and Revised Quotations

The initial provider offer is an estimated price before inspection.

After inspection, the provider may submit a revised quotation.

## Revised price workflow

1. Worker inspects the issue.
2. Worker reports findings to the provider.
3. Provider reviews the findings.
4. Provider submits a revised quotation.
5. Quotation includes amount and reason.
6. Optional breakdown may be provided.
7. Customer receives the revision.
8. Customer approves or rejects it.
9. Work continues only according to the approved price.

Suggested statuses:

- `PENDING`
- `APPROVED`
- `REJECTED`
- `EXPIRED`

Rules:

- No silent price changes.
- Keep price revision history.
- No additional chargeable work before required customer approval.
- A rejected quotation must follow the defined cancellation/dispute workflow.
- Notify relevant users about price changes and decisions.

### Pricing decisions (2026-12-10; replaces steps 2–4 above)

- Each offer has a price type chosen by the provider: `FIXED` (cannot change after inspection) or `ESTIMATE` (final price set after inspection). Estimate offers include an inspection fee (0 allowed).
- On estimate jobs, after inspection the worker enters the new price and reason; it goes straight to the customer for approval. The worker cannot start work while it is pending.
- Customer approves → the new price becomes the agreed price and work starts. Customer rejects → no work is done; the job closes as `INSPECTION_ONLY` and only the inspection fee is collected.
- One pending revision per job; every revision is kept as price history.

---

# 15. Socket.IO — Real-Time Application Communication

Use Socket.IO for real-time in-app updates.

Do not use polling as the primary mechanism for features that require live updates when Socket.IO is appropriate.

## Required events

### Request events

```text
request:broadcast
request:viewed
request:activity_updated
request:radius_expanded
```

### Offer events

```text
offer:submitted
offer:accepted
offer:rejected
offer:expired
offer:withdrawn
```

### Worker events

```text
worker:reserved
worker:released
```

### Job events

```text
job:assigned
job:status_updated
```

### Pricing events

```text
price:revised
price:approved
```

### Notification events

```text
notification:created
```

## Socket.IO security

- Authenticate socket connections using JWT.
- Derive authorized rooms on the server.
- Never trust room IDs supplied by the client.
- Verify ownership and role for sensitive events.
- Persist important database changes before emitting events.
- Do not expose private information through broad rooms.
- Handle disconnects and reconnections.
- Prevent duplicate event processing where necessary.

## Socket.IO responsibilities

Use Socket.IO for:

- Incoming request alerts while a provider is online.
- Request activity counts.
- New offer updates.
- Offer countdown synchronization.
- Job status changes.
- Worker status updates.
- Price revision updates.
- In-app notification updates.
- Relevant live dashboard updates.

Socket.IO is not a replacement for persistent notifications.

---

# 16. Firebase Cloud Messaging (FCM) — Push Notifications

Integrate Firebase Cloud Messaging for browser push notifications.

FCM is required in addition to Socket.IO.

### Important architecture decision

Use:

- **Socket.IO:** real-time in-app updates.
- **Firebase Cloud Messaging:** push notifications when users are in the background or not actively viewing the application.
- **Supabase PostgreSQL:** persistent notification records and device-token metadata.

Do not introduce Firebase Realtime Database or Firestore just to implement notifications.

## 16.1 Firebase setup

Use Firebase Cloud Messaging Web SDK on the frontend.

Use Firebase Admin SDK on the backend.

Configure:

- Firebase project.
- Firebase Web App.
- Web Push VAPID key.
- Firebase Admin credentials.
- Service worker for background push handling.
- Notification permission workflow.

Keep all Firebase Admin credentials on the backend.

Never expose service account private keys in frontend code or commit them to Git.

## 16.2 Device token management

Create a `DeviceToken` model or equivalent database structure.

Store relevant fields:

- User ID.
- FCM token.
- Device/browser information where appropriate.
- Created timestamp.
- Updated timestamp.
- Active/inactive status.

Requirements:

- Register FCM tokens for authenticated users.
- Associate tokens with the correct user.
- Support token refresh.
- Allow users to have multiple registered devices.
- Deactivate invalid or expired tokens.
- Remove or deactivate tokens when users log out where appropriate.
- Never trust a user ID supplied by the frontend when associating a token.

## 16.3 Notification storage

Use a persistent `Notification` model.

Suggested fields:

- ID.
- User ID.
- Type.
- Title.
- Message.
- Related entity type.
- Related entity ID.
- Read status.
- Created timestamp.

Persist notifications before attempting delivery.

This ensures that notifications remain available even when:

- The user is offline.
- FCM delivery fails.
- The browser is closed.
- The user reconnects later.

## 16.4 Notification workflow

When a notification-worthy event occurs:

1. Complete the relevant business operation.
2. Persist the notification in PostgreSQL.
3. Emit the Socket.IO notification event to the authorized user.
4. Send an FCM push notification when appropriate.
5. Record or log delivery errors.
6. Keep the notification available in the application's notification center.

Do not let an FCM delivery failure undo an already successful marketplace transaction.

## 16.5 Important notification events

Send relevant notifications for:

### Customer

- New provider offer.
- Offer accepted.
- Offer rejected where relevant.
- Offer expired.
- Provider assigned.
- Worker on the way.
- Worker arrived.
- Price revision submitted.
- Price revision approved or rejected.
- Job completed.
- Payment update.
- Dispute update.

### Provider

- New eligible service request.
- Customer accepts offer.
- Customer rejects offer.
- Offer expires.
- Worker assignment update.
- Job cancellation.
- Price approval update.
- Relevant customer/job updates.

### Worker

- New job assignment.
- Assignment change.
- Job cancellation.
- Relevant job instructions or status updates.

### Administrator

- Provider verification submission.
- New dispute.
- Important platform events requiring administrative attention.

Do not send every internal event as a push notification.

Use notification preferences and relevance to avoid overwhelming users.

## 16.6 Foreground and background behavior

### When application is open

- Use Socket.IO to update the interface immediately.
- Update the notification center.
- Avoid displaying duplicate alerts from both Socket.IO and FCM unnecessarily.

### When application is in the background

- Use FCM to deliver push notifications.
- Support the appropriate service worker and browser notification handling.

### When application is closed

- FCM may deliver notifications when the browser and platform support it and the user has granted permission.
- Do not promise delivery in every browser or operating-system condition.

## 16.7 Notification permissions and UX

- Do not request notification permission immediately when the user opens the site.
- Explain the benefit before requesting permission.
- Provide a clear enable-notifications action.
- Handle permission denial gracefully.
- Keep in-app notifications working even when push permission is denied.
- Show notification history.
- Support read/unread states.
- Avoid duplicate notifications.

## 16.8 Firebase service worker

Implement the correct Firebase messaging service worker for the selected SDK setup.

Ensure:

- Correct Firebase configuration.
- Background message handling.
- Appropriate notification display.
- Click behavior opens the relevant application route.
- No secrets are included in the service worker.

Verify that service worker paths and production hosting configuration are correct.

## 16.9 FCM implementation structure

Suggested backend structure:

```text
backend/src/services/notifications/
  notification.service.js
  fcm.service.js
  notification-delivery.service.js
```

Suggested frontend structure:

```text
frontend/src/
  services/
    firebase.js
    messaging.service.js
  hooks/
    useNotifications.js
  components/
    NotificationBell.jsx
  firebase-messaging-sw.js
```

Adapt to the actual project structure.

Do not duplicate notification business logic across controllers.

---

# 17. Shop Discovery

Shop Discovery is separate from the request broadcasting workflow.

Do not remove Shop Discovery simply because ProntoGo has a request-and-offer marketplace.

## Customer features

- Browse nearby shops.
- Search shops.
- Filter by category.
- View shop details.
- View service catalogs.
- View available products or services where supported.
- Save favorite shops.
- Remove favorite shops.
- Access shop contact and location information.

## Provider features

- Create and manage shop profiles.
- Manage shop details.
- Add and update service catalogs.
- Upload catalog images through Cloudinary.
- Manage relevant business information.

Use responsive layouts and mobile-friendly cards.

---

# 18. AI and Machine Learning — Future Development

Do not confuse ordinary backend filtering with machine learning.

## Initial provider matching

Start with rule-based eligibility:

- Matching category/service.
- Approved provider.
- Provider online.
- Service coverage.
- Geographic distance.
- At least one available worker.

This is rule-based matching, not ML.

## AI problem diagnosis using RAG

Future customer assistance workflow:

1. Customer enters a problem through text or voice.
2. System identifies possible service category and problem type.
3. Retrieve relevant information from a structured knowledge base.
4. Use RAG to provide relevant, safe possible solutions.
5. Ask follow-up questions when necessary.
6. Customer confirms whether the issue is solved.
7. If unresolved, allow the customer to create a service request.

Do not present generated suggestions as confirmed professional diagnoses.

Use Supabase pgvector for vector retrieval where appropriate.

Keep this feature separate from the core marketplace workflow.

## Worker recommendation using XGBoost

Future worker ranking can consider:

- Skill match.
- Distance.
- Rating.
- Completion rate.
- Workload.
- Response rate.
- Availability.

Do not claim the model is trained or effective without:

- Actual or appropriately prepared data.
- A documented training process.
- Evaluation metrics.
- Testing.
- Model versioning.

Do not present synthetic data as real customer/provider activity.

## OCR provider verification (decision 2026-12-10: implemented in Phase 4)

- Engine: Tesseract.js (local, English data bundled; no external OCR service).
- Provider uploads CNIC front + shop utility bill and enters name as on CNIC + CNIC number.
- OCR checks: CNIC number (exact), name (every word, fuzzy), bill address vs shop address (score threshold).
- All three checks match → provider auto-approved. Any mismatch or unreadable photo → PENDING for admin review.
- One CNIC per provider. Admin can approve, reject, or revoke (including auto-approved providers).
- Raw OCR text is admin-only; providers see pass/fail per check.

---

# 19. API and Backend Quality

Implement consistent REST API conventions.

Requirements:

- Appropriate HTTP methods.
- Correct status codes.
- Input validation.
- Authentication.
- Authorization.
- Consistent response structure.
- Centralized error handling.
- Pagination where needed.
- Search/filter support where appropriate.
- Safe database operations.

Do not return sensitive database fields unnecessarily.

Do not implement all endpoints in one controller.

Document APIs and their expected request/response structures.

---

# 20. Important Business Rules — Must Never Be Violated

1. Only approved providers receive eligible requests.
2. Providers must match the requested service category.
3. Provider online status and worker availability are separate.
4. A provider needs at least one eligible available worker.
5. A worker cannot have multiple active reservations or assignments.
6. No offer can be submitted without a valid worker reservation.
7. Preparation reservations must expire safely.
8. Each submitted offer has its own independent 59-second customer decision timer.
9. The provider response window is separate and must be at least 5 minutes.
10. Backend time is authoritative for timers.
11. Only one offer can win a request.
12. Acceptance must be concurrency-safe.
13. Exactly one job must be created after acceptance.
14. Competing offers must close after acceptance.
15. Competing worker reservations must be released.
16. Radius expansion must not duplicate provider notifications.
17. Rejected, expired, and withdrawn offers must release applicable reservations.
18. Cancellation must release applicable reservations.
19. Reassignment must safely release the previous assignment.
20. Revised pricing requires customer approval.
21. Workers cannot independently change approved prices.
22. Only authorized users can update relevant statuses.
23. Voice transcription must be confirmed before request submission.
24. Customer problem images must be access-controlled.
25. Private identity documents must never be publicly accessible.
26. Notifications must be persisted independently of successful push delivery.
27. Socket rooms and FCM device tokens must be authorized.
28. Mobile responsiveness is required for every application role.

---

# 21. Testing Requirements

Test continuously during implementation.

Do not wait until the end to test the entire project.

## Authentication

- Registration.
- Login.
- Invalid credentials.
- JWT expiration.
- Protected endpoints.
- Role-based permissions.
- Unauthorized access.

## Provider and worker

- Provider registration.
- Provider verification.
- Approval/rejection.
- Worker creation.
- Worker availability.
- Worker skills.
- Provider online/offline state.
- Multiple simultaneous provider requests.

## Customer requests

- Text request.
- Urdu text.
- Roman Urdu text.
- Voice recording.
- Urdu speech transcription.
- Roman Urdu transliteration.
- Transcript editing.
- Transcript confirmation.
- Multiple image uploads.
- Image previews and removal.
- Image access restrictions.
- Location selection.
- Radius selection.
- Response window validation.
- Rejection of response windows below 5 minutes.

## Broadcasting

- Correct provider matching.
- Geographic radius filtering.
- Category filtering.
- Provider approval filtering.
- Provider online filtering.
- Worker availability filtering.
- Request activity counts.
- Broadcast round persistence.
- Radius expansion.
- No duplicate notifications.

## Offers and reservations

- Worker reservation.
- Duplicate reservation prevention.
- Offer submission.
- Offer preparation timeout.
- Independent 59-second timers.
- Offer expiration.
- Offer withdrawal.
- Offer rejection.
- Simultaneous acceptance attempts.
- Exactly one job creation.
- Competing offer closure.
- Reservation release.

## Jobs and pricing

- Job assignment.
- Worker workflow.
- Job status transitions.
- Status history.
- Inspection.
- Revised quotation.
- Customer approval.
- Customer rejection.
- Prevention of unauthorized price changes.
- Cancellation.
- Reassignment.

## Realtime

- Socket authentication.
- Authorized rooms.
- Request broadcast.
- Offer updates.
- Activity updates.
- Job status updates.
- Price updates.
- Disconnect/reconnect.
- Duplicate event handling.

## Firebase notifications

- FCM token registration.
- Token refresh.
- Multiple devices.
- Invalid token handling.
- Notification persistence.
- Foreground notifications.
- Background notifications.
- Notification click navigation.
- Permission denied behavior.
- Logout token handling.
- FCM failure without transaction failure.
- No duplicate user alerts.

## Shop Discovery

- Shop search.
- Category filtering.
- Nearby shops.
- Shop details.
- Catalog management.
- Favorites.
- Mobile layout.

## Responsive UI

Test all major screens at the viewport sizes specified in Section 6.

Check mobile navigation, forms, maps, image upload, voice recording, notifications, offers, job tracking, and worker actions.

## Testing tools

Use:

- Postman.
- Automated backend tests.
- Frontend component tests where appropriate.
- Browser testing.
- Responsive viewport testing.
- Database verification.

Never claim a test passed unless it was actually executed and its result was verified.

---

# 22. Implementation Phases

Follow these phases in order.

Complete each phase, test it, and update TODO.md before moving to the next.

## Phase 1 — Project inspection and planning

1. Read CLAUDE.md.
2. Inspect the actual ProntoGo repository.
3. Inspect the customer prototype repository.
4. Inspect the provider prototype repository.
5. Inspect the Dribbble reference.
6. Identify existing working features.
7. Identify missing features.
8. Identify architectural problems.
9. Create or update TODO.md.
10. Begin implementation without stopping at planning.

Do not overwrite existing working code.

## Phase 2 — Database and architecture

1. Inspect the existing database.
2. Configure Supabase PostgreSQL.
3. Configure Prisma.
4. Review and implement the required schema.
5. Create migrations.
6. Implement repositories.
7. Implement services.
8. Implement controllers and routes.
9. Implement validation and error handling.

## Phase 3 — Authentication and profiles

1. Registration.
2. Login.
3. JWT.
4. bcrypt.
5. Role-based authorization.
6. Customer profile.
7. Provider profile.
8. Worker profile.
9. Admin access.

## Phase 4 — Provider verification and worker management

1. Provider verification submission.
2. Admin approval/rejection.
3. Provider categories.
4. Coverage areas.
5. Worker CRUD.
6. Worker skills.
7. Worker availability.
8. Provider online/offline status.

## Phase 5 — Storage and customer request input

1. Cloudinary configuration (all files; private documents as authenticated assets).
2. Storage service abstraction.
4. Secure image uploads.
5. Multiple image previews.
6. Text problem descriptions.
7. Urdu-capable speech-to-text integration.
8. Roman Urdu transliteration.
9. Editable transcription.
10. Customer confirmation.
11. Location selection.
12. Search radius.
13. Preferred time.
14. Minimum 5-minute provider response window.
15. Final request review and submission.

## Phase 6 — Matching and broadcasting

(Decision 2026-12-10: also includes Socket.IO setup for request events, and Urdu / Roman Urdu description versions with the provider language setting.)

1. Geographic matching.
2. Category filtering.
3. Provider eligibility.
4. Worker availability checks.
5. Broadcast rounds.
6. Duplicate notification prevention.
7. Request activity.
8. Response window handling.
9. Radius expansion.

## Phase 7 — Provider request and offer management

1. Incoming request dashboard.
2. Request details.
3. Authorized image viewing.
4. Worker selection.
5. Worker reservation.
6. Estimated price.
7. Arrival estimate.
8. Offer submission.
9. Offer withdrawal.
10. Reservation expiration.

## Phase 8 — Customer offers and acceptance

1. Offer comparison.
2. Independent 59-second timers.
3. Offer expiration.
4. Offer rejection.
5. Offer acceptance.
6. Atomic acceptance.
7. Competing offer closure.
8. Exactly one job creation.
9. Reservation release.

## Phase 9 — Job and worker workflow

1. Job assignment.
2. Worker job screen.
3. Assignment confirmation.
4. Travelling.
5. Arrival.
6. Inspection.
7. Work commencement.
8. Completion.
9. Job history.

Keep the worker interface simple and mobile-friendly.

## Phase 10 — Variable pricing

1. Inspection findings.
2. Revised quotation.
3. Price breakdown.
4. Customer approval.
5. Customer rejection.
6. Price history.
7. Authorization rules.

## Phase 11 — Realtime and Firebase notifications

(Decision 2026-12-10: Socket.IO server setup, cookie/JWT socket authentication, user/provider rooms and request events were built early in Phase 6.)

1. Socket.IO server setup.
2. Socket JWT authentication.
3. Authorized rooms.
4. Request events.
5. Offer events.
6. Job events.
7. Price events.
8. Firebase project configuration.
9. Firebase Admin SDK.
10. Frontend Firebase Messaging SDK.
11. FCM service worker.
12. Device token registration.
13. Persistent notifications.
14. Foreground/background handling.
15. Notification click navigation.
16. Token refresh and invalid-token handling.

## Phase 12 — Shop Discovery

1. Shop listing.
2. Shop search.
3. Category filtering.
4. Nearby shops.
5. Shop details.
6. Service catalogs.
7. Favorites.
8. Provider shop management.

## Phase 13 — Responsive UI and final audit

Responsive design must already be applied during earlier phases. This phase is a complete responsive audit, not the first time mobile support is added.

1. Inspect all customer screens.
2. Inspect all provider screens.
3. Inspect all worker screens.
4. Inspect all admin screens.
5. Fix mobile navigation.
6. Fix overflowing layouts.
7. Fix forms and cards.
8. Fix maps.
9. Fix modals.
10. Fix notification interfaces.
11. Verify tablet and desktop layouts.
12. Perform security audit.
13. Perform API audit.
14. Perform Socket.IO audit.
15. Perform FCM audit.
16. Run integration and end-to-end tests.
17. Update documentation.

## Phase 14 — Documentation and delivery

Provide:

- Installation instructions.
- Frontend setup.
- Backend setup.
- Environment variable documentation.
- Supabase setup.
- Prisma migration instructions.
- Cloudinary setup.
- Firebase setup.
- Speech-to-text setup.
- Database seed instructions.
- Development account instructions.
- API documentation.
- Socket event documentation.
- Notification documentation.
- Postman collection.
- Known limitations.
- Remaining tasks.

---

# 23. Token and Context Efficiency

Work efficiently without sacrificing implementation quality.

## Before making changes

- Read CLAUDE.md.
- Read TODO.md.
- Inspect relevant source files.
- Understand existing code before changing it.
- Identify dependencies and related modules.
- Check whether the feature already exists.

## While implementing

- Work on one logical feature at a time.
- Reuse existing components.
- Avoid unnecessary dependencies.
- Avoid duplicate code.
- Avoid repeatedly reading unrelated files.
- Do not print entire files unless necessary.
- Keep explanations and progress updates concise.
- Make focused changes.
- Test after meaningful changes.

## Do not

- Recreate working modules.
- Replace the entire application unnecessarily.
- Build a second database.
- Introduce Firebase Realtime Database or Firestore without an approved reason.
- Duplicate Socket.IO functionality with another real-time system.
- Create unnecessary classes.
- Overcomplicate the architecture.
- Skip security checks.
- Skip mobile responsiveness.
- Claim incomplete features are finished.
- Sacrifice testing for token savings.

## Autonomous implementation

Continue through the implementation phases without asking for approval after every small step.

Ask for clarification only when:

- Required credentials are unavailable.
- A destructive operation could affect existing data.
- A major business requirement is genuinely ambiguous.
- An external service requires an account or configuration that cannot be completed safely.

Do not invent credentials or fabricate integration results.

---

# 24. TODO.md Maintenance

Maintain a root-level TODO.md.

Update it after each meaningful implementation task.

Include:

```text
# ProntoGo Implementation Progress

## Completed
- Features actually implemented.

## In Progress
- Current implementation task.

## Pending
- Features not yet implemented.

## Files Changed
- Important modified or created files.

## Database Changes
- Schema changes.
- Migrations.
- Indexes.

## Integrations
- Supabase.
- Cloudinary.
- Firebase FCM.
- Socket.IO.
- Speech-to-text.
- Maps.

## Tests Executed
- Test name.
- Result.
- Any failures.

## Known Bugs / Limitations
- Actual unresolved issues.

## Exact Next Task
- The next implementation task.
- Relevant files.
- Required action.
```

Do not mark a feature completed merely because its UI exists.

A feature is complete only when its relevant frontend, backend, database, validation, security, and testing requirements have been addressed.

If context is limited, update TODO.md before stopping.

When resuming:

1. Read CLAUDE.md.
2. Read TODO.md.
3. Inspect the relevant files.
4. Continue from the exact next task.

---

# 25. Final Delivery Requirements

The final ProntoGo implementation should provide:

## Customer

- Responsive customer interface.
- Registration and login.
- Profile and address management.
- Problem description through text.
- Voice recording.
- Urdu speech-to-text.
- Roman Urdu transcription.
- Editable and confirmed transcription.
- Multiple problem images.
- Secure image access.
- Location selection.
- Radius selection.
- Minimum 5-minute response window.
- Request broadcasting.
- Live request activity.
- Radius expansion.
- Provider offers.
- Separate 59-second offer timers.
- Offer acceptance/rejection.
- Job tracking.
- Revised price approval.
- Notifications.
- Shop discovery.
- Shop catalogs.
- Favorite shops.

## Provider

- Responsive provider interface.
- Registration.
- Verification.
- Business profile.
- Service categories.
- Coverage areas.
- Worker management.
- Worker availability.
- Incoming requests.
- Authorized problem image viewing.
- Worker selection.
- Worker reservation.
- Estimated price.
- Arrival estimate.
- Offer management.
- Revised quotations.
- Job management.
- Notifications.
- Shop/catalog management.

## Worker

- Responsive, mobile-friendly worker interface.
- Assigned jobs only.
- Simple step-by-step workflow.
- Assignment confirmation.
- Travelling status.
- Arrival status.
- Inspection.
- Work status.
- Completion.
- Optional completion images.
- Relevant push notifications.

## Administrator

- Responsive admin interface.
- User management.
- Provider verification.
- Category/service management.
- Dispute management.
- Platform monitoring.
- Important notifications.

## Backend and infrastructure

- Layered architecture.
- Supabase PostgreSQL.
- Prisma schema and migrations.
- JWT authentication.
- Role-based access control.
- REST APIs.
- Socket.IO real-time communication.
- Firebase Cloud Messaging.
- Persistent notification records.
- Cloudinary image and private document management.
- Urdu-capable speech-to-text integration.
- Roman Urdu transliteration.
- Secure environment configuration.
- API and socket documentation.
- Postman collection.
- Automated tests.
- Installation and deployment instructions.

---

# 26. Start Working Now

Do not stop after generating a plan.

Start by:

1. Reading this CLAUDE.md.
2. Inspecting the actual ProntoGo repository.
3. Inspecting the customer Lovable repository.
4. Inspecting the provider Lovable repository.
5. Inspecting the Dribbble design reference.
6. Comparing the existing implementation against the requirements.
7. Updating TODO.md.
8. Identifying the first implementation phase.
9. Starting actual implementation.

Preserve existing working code.

Use the prototypes as references, not as replacement applications.

Implement features phase by phase, test them, maintain TODO.md, and continue until the project is complete or a genuine external dependency blocks progress.

**Final principle: Build a secure, working, user-friendly, mobile-responsive ProntoGo marketplace. Prioritize correct business workflows, maintainable architecture, real integrations, and tested functionality over superficial UI completion or unnecessary complexity.**