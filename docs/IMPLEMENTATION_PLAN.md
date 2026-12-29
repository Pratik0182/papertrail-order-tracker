# Implementation Plan — PaperTrail Order Tracker

Each phase maps to a clean, incremental Git commit so reviewers can follow how the app developed.

1. **Planning Docs** (`docs/`): PRD, TRD, App Flow, UI Design Brief, Backend Schema, Implementation Plan.
2. **Project Scaffold**: Next.js App Router + TypeScript + Tailwind CSS + ESLint + Vitest + Zod + `data/orders.json` + `.env.example` + `.gitignore`.
3. **Config & Constants** (`src/lib/config.ts`): Single `APP_TODAY` source (`2027-01-11`), service SLAs, canonical stage order, friendly customer copy.
4. **Database Layer** (`prisma/schema.prisma`, `prisma/seed.ts`, `src/lib/prisma.ts`): Prisma ORM + SQLite schema, initial migration/push, idempotent untidy-data seed script.
5. **Domain Rules Engine** (`src/lib/working-days.ts`, `src/lib/order-rules.ts`, `src/lib/priority.ts`, `src/lib/customer-view.ts`, `src/lib/validation.ts`, `src/lib/rate-limit.ts`):
   - Timezone-safe UTC working-day arithmetic
   - Strict stage & hold state machine
   - Untidy-data warnings & duplicate detection
   - Part 2 Top 10 priority scorer with transparent reasons
   - Privacy-safe customer DTO allowlist
6. **Domain Tests** (`tests/*.test.ts`): Vitest tests for calendar math, illegal transitions, hold/resume rules, health statuses, Top 10 ranking, and customer privacy leaks.
7. **API Routes** (`src/app/api/**`):
   - `GET /api/health`
   - `GET /api/orders`
   - `GET /api/orders/[reference]`
   - `POST /api/orders/[reference]/transition`
   - `POST /api/customer/lookup`
8. **Operations Console UI** (`/`, `/orders/[reference]`): KPI strip, `9 am Top 10` / `All orders` switch, stage & health filters, search, warnings callout, detail view with stage actions, hold/resume form, and audit history.
9. **Customer Status Portal** (`/track`): Calm lookup form, plain-English 5-step progress rail, generic mismatch errors, loading & failure states.
10. **Pre-Deploy Hardening & Verification**: Security headers, `error.tsx` / `loading.tsx`, API integration tests, `npm audit`, `scripts/smoke.mjs`, full build + smoke test pass, live verification.
11. **Documentation & Demo Prep**: Concise `README.md` (≤3 commands, ambiguities, ≤200-word Part 2, Prisma learnings, honest AI notes, unfinished/time spent), `docs/DEPLOY_CHECKLIST.md` (all 20 items from the checklist video), and `docs/VIDEO_SCRIPT.md` (3–5 min recording guide).
