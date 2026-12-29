# Technical Requirements Document (TRD) — PaperTrail Order Tracker

## 1. Stack Selection
- **Framework**: Next.js (App Router) + React + TypeScript (strict mode)
- **Database & ORM**: **Prisma ORM** *(chosen as the "new tool" — also used at Globeia)* with **SQLite** (`prisma/dev.db`) for zero-friction, 3-command local setup after cloning.
- **Validation**: `zod` for request bodies, query filters, and environment configuration.
- **Styling**: Tailwind CSS with semantic design tokens (`globals.css`).
- **Testing**: `vitest` for pure domain rules, Part 2 ranking, privacy allowlist, and API validation tests.
- **Hosting Path**: Compatible with Node.js hosts (Railway/Render/Fly) with persistent volume; for serverless hosts like Vercel, swap Prisma provider to PostgreSQL (Neon / Prisma Postgres) as documented in README.

## 2. Why Prisma + SQLite?
- Globeia uses Prisma, making it the highest-signal "new tool" to learn.
- SQLite is explicitly permitted by the task and guarantees **≤3 commands** to run and test after cloning (`npm install`, `npm run setup`, `npm run dev` / `npm test`) with **zero Docker or cloud DB signup**.
- All queries use parameterized Prisma Client calls with explicit `select` clauses.

## 3. Configuration
Centralized in `src/lib/config.ts`:
- `APP_TODAY`: reads `process.env.APP_TODAY`, validated as `YYYY-MM-DD`, defaults to `"2027-01-11"`.
- `SERVICE_CONFIG`: SLA working days and human labels for `POLICE_CERT`, `APOSTILLE`, `FINGERPRINT`.
- `STAGES`: ordered array of canonical workflow stages.
- `AT_RISK_WORKING_DAYS`: `2`.

## 4. API Design
| Method | Endpoint | Purpose | Key Validation / Responses |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Production smoke check + DB connectivity + `appToday` | `200 { ok, db, appToday, orderCount }` |
| `GET` | `/api/orders` | List orders with computed SLA, health, warnings, Top 10 rank | Filters: `stage`, `health`, `view=all\|top10`, `q` |
| `GET` | `/api/orders/[reference]` | Single order detail + audit history | `404` if not found |
| `POST` | `/api/orders/[reference]/transition` | Execute `advance`, `hold`, or `resume` | Zod schema + actor name required + atomic `prisma.$transaction` write + `409 Conflict` on illegal rule violation |
| `POST` | `/api/customer/lookup` | Customer self-service status lookup | Rate-limited; requires `reference` + `email`; returns `404` generic message on mismatch to prevent enumeration; explicit allowlist DTO |

## 5. Security & Reliability Controls (from Pre-Deploy Checklist)
- Zod input validation on every route handler and env variable.
- Sliding-window rate limiter on `/api/customer/lookup` (20 req/min/IP) and mutation endpoint (60 req/min/IP). *(Note: in-memory limiter is single-instance; use Upstash Redis for multi-instance production.)*
- Security headers in `next.config.ts`: `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`.
- Generic error responses in production (no stack traces leaked); structured server logs.
- No secrets committed; `.env.example` documents optional vars.
- Atomic `$transaction` when mutating an order and appending its `OrderEvent`.

## 6. Testing Strategy
- Unit tests (`tests/working-days.test.ts`): weekday counting, weekend `receivedOn` (`PT-1006`), `APP_TODAY` comparisons, due dates for all 3 services.
- Unit tests (`tests/order-rules.test.ts`): all legal & illegal transitions (skip, backward, hold from delivered, empty hold reason, resume to `heldFrom`, resume when not on hold), health classification (`LATE`, `AT_RISK`, `ON_TRACK`, `DELIVERED`), duplicate & missing-reason warnings.
- Unit tests (`tests/priority.test.ts`): Top 10 ranking determinism, exclusion of `DELIVERED`/`ON_HOLD`, `neededBy` boost, tie-breakers.
- Unit/contract tests (`tests/customer-view.test.ts`): verify allowlist strips `holdReason`, `stageSince`, `heldFrom`, actor names, history, and warnings.
- Integration/smoke tests (`scripts/smoke.mjs`): verifies `/api/health`, `/api/orders`, illegal API transition rejection, valid transition + audit check (rolled back or on test DB), and customer privacy check.
