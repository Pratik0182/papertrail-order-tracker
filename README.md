# PaperTrail — Order Tracker

![CI](https://github.com/Pratik0182/papertrail-order-tracker/actions/workflows/ci.yml/badge.svg)

- **Live demo (Vercel + Prisma Postgres):** https://papertrail-order-tracker-indol.vercel.app
- **Customer status portal:** https://papertrail-order-tracker-indol.vercel.app/track

An operations triage console and plain-language customer status portal for tracking official international document orders (`POLICE_CERT`, `APOSTILLE`, `FINGERPRINT`), built with **TypeScript, Next.js (App Router), Prisma ORM (SQLite locally / PostgreSQL in production), Zod, Tailwind CSS, and Vitest**.

Simulated "today" is **Monday, 11 January 2027** (`2027-01-11`), configured in one place in [`src/lib/config.ts`](src/lib/config.ts) (overridable via `APP_TODAY` in `.env`).

---

## Run Locally (3 commands after cloning)

```bash
npm install
npm run setup
npm run dev
```

- **Operations console:** `http://localhost:3000`
- **Customer status portal:** `http://localhost:3000/track`
- **Automated tests:** `npm test`
- **Production smoke check (with server running):** `npm run smoke`
- **Reset database to clean sample data:** `npm run db:reset`

*(No Docker, external database, or manual `.env` copy is required — `npm run setup` creates `.env` from `.env.example`, generates Prisma Client, creates `prisma/dev.db`, and idempotently seeds `data/orders.json`.)*

---

## Choices Made Where Rules or Data Were Unclear

| Item | Choice | Why |
| --- | --- | --- |
| `PT-1003` email `"Mei.Tanaka@Example.com "` | Store `emailNormalized` (`trim().toLowerCase()`) and keep `emailOriginal` | Prevents customer lookup misses while preserving raw source data for debugging. |
| `PT-1006` received Sat `2027-01-02` | Day 1 starts Mon `2027-01-04` (due Fri `2027-01-15`); flagged with info badge | Follows *"Day 1 is the first working day after received"* literally with no special cases. |
| `PT-1007` & `PT-1008` identical orders | Keep both rows; show **Possible duplicate** warning badge | Real ops spreadsheets can contain two valid orders for the same day or accidental double-entry — humans should resolve it. |
| `PT-1009` (`ON_HOLD`, `holdReason: null`) | Import as-is with **Missing hold reason** warning; require non-empty reason on all new holds | Never invent fake historical reasons, while strictly enforcing the rule going forward. |
| `PT-1011` (`neededBy: 2027-01-14` < SLA `2027-01-22`) | Keep both dates visible and flag **Customer deadline earlier than SLA target** | Ops needs to spot unrealistic/urgent customer expectations without hiding standard SLA targets. |
| SLA clock during `ON_HOLD` | Do not pause the SLA clock | Matches *"Late: the due date has passed and the order isn't delivered"* and prevents stalled holds from disappearing. |
| Dates in DB | Stored as `YYYY-MM-DD` strings and computed strictly in UTC | Eliminates timezone bugs (e.g., midnight IST shifting `2027-01-11` to `2027-01-10`). |
| Customer privacy boundary | Explicit allowlist DTO (`src/lib/customer-view.ts`) | Hides internal `holdReason`, `heldFrom`, `stageSince`, email, staff actor names, audit history, duplicate flags, and warnings. Mismatched lookups return a generic `404`. |

---

## Part 2 — "9 am: Which 10 of 40 Open Orders?"

The **9 am Top 10** view ranks actionable open orders—excluding `DELIVERED` and `ON_HOLD`—so the lead gets 10 moves she can actually make now. A separate notice flags held orders (including `PT-1009`, missing a hold reason) so nothing disappears.

Each order gets a deterministic score: SLA lateness leads (`+60`, plus `+8` per overdue working day, capped at `+32`), followed by due today (`+50`) and at-risk orders (`+35`/`+25`). Earlier customer `neededBy` dates add `+20` to `+40`. Orders stalled over two working days in one stage gain up to `+12`. Ties break by earliest effective due date, `stageSince`, and reference. Reason chips explain every rank.

**Where it picks badly:** It trusts unverified `neededBy` dates and ignores effort per stage. An unrealistic customer deadline can jump ahead of a genuinely late order, while a quick two-minute `ISSUED` dispatch may sit behind a slow agency chase.

**What I'd ask her first:** Are `neededBy` dates verified commitments or guesses, and do some services carry higher penalties or effort?

---

## New Tool Learned: Prisma ORM

- **Why Prisma:** Globeia lists Prisma in its backend stack, and I wanted hands-on experience with schema-driven ORM modeling and atomic transactions.
- **How I learned it:** Read the official Prisma documentation and agent skills (`prisma-client-api`, `prisma-database-setup`), built the `Order`/`OrderEvent` schema in [`prisma/schema.prisma`](prisma/schema.prisma), wrote an idempotent seed script in [`prisma/seed.ts`](prisma/seed.ts), and wrapped state updates + audit writes inside `prisma.$transaction`.
- **One thing that confused me:** SQLite doesn't support Prisma's native `enum` blocks the same way PostgreSQL does, and Prisma's major version jump (v6 → v8) changes setup defaults compared to older tutorials. Pinning `prisma@6.19.3` and modeling enums as validated `String` columns with Zod + TypeScript literal unions kept the schema portable and predictable.

---

## How I Used AI

- **What AI did:** Drafted the initial planning docs (`docs/`), Next.js/Prisma boilerplate, pure domain rule functions, Vitest test cases, and Tailwind UI components, then ran lint/typecheck/tests/build/smoke checks.
- **What I checked:** Verified every working-day due date by hand against a Jan 2027 calendar (`PT-1001` = Thu Jan 7, `PT-1002` = Mon Jan 11, `PT-1006` = Fri Jan 15, `PT-1009` = Wed Jan 6), confirmed API rejections on illegal transitions (`400`/`409`), and checked `/api/customer/lookup` payloads to ensure `holdReason` and internal fields never leak.
- **One thing it got wrong / changed:** The first `eslint.config.mjs` used `@eslint/eslintrc` `FlatCompat`, which doesn't match Next.js 16's native flat-config export — updated it to import `eslint-config-next/core-web-vitals` directly. It also initially left a dead test snippet in `scripts/smoke.mjs`, which was removed before running verification.

---

## Pre-Deployment Audit & Planning Docs

- Planning docs: [`PRD`](docs/PRD.md) · [`TRD`](docs/TRD.md) · [`App Flow`](docs/APP_FLOW.md) · [`UI Design Brief`](docs/UI_DESIGN_BRIEF.md) · [`Backend Schema`](docs/BACKEND_SCHEMA.md) · [`Implementation Plan`](docs/IMPLEMENTATION_PLAN.md)
- 20-point pre-deploy audit: [`docs/DEPLOY_CHECKLIST.md`](docs/DEPLOY_CHECKLIST.md)
- 3–5 minute video recording script: [`docs/VIDEO_SCRIPT.md`](docs/VIDEO_SCRIPT.md)

### Hosting Note
SQLite keeps local cloning effortless (≤3 commands, no external DB). For a persistent serverless deployment (e.g., Vercel), switch `datasource db.provider` in `prisma/schema.prisma` to `postgresql` and connect a managed database (such as Prisma Postgres or Neon) via `DATABASE_URL`. For multi-instance hosting, replace the in-memory limiter in `src/lib/rate-limit.ts` with Upstash Redis.

---

## Unfinished, Next Steps & Time Spent

- **Rough time spent:** ~4.5 hours across planning docs, DB/seed, domain rules + tests, UI, audit, and verification.
- **Unfinished / next steps:**
  - Real ops authentication (SSO / role-based access) and proper server-side session logging
  - Ability to mark two possible duplicate rows (`PT-1007` / `PT-1008`) as linked or merged with an audit event
  - Adding a manual "Create order" form for intake staff
  - Public holiday calendar table per country instead of Mon–Fri only
  - Persistent PostgreSQL + Redis-backed rate limiting + Sentry error tracking for production
