# 3–5 Minute Demo Video Script

Target length: **4 minutes**. Plain screen recording (OBS / Loom / Windows Snipping Tool).

## 0:00 – 0:30 · Problem & Setup
- Show the running app at `http://localhost:3000`.
- Say: *"This is PaperTrail — an order-tracking console and customer status portal built with Next.js, TypeScript, Prisma (SQLite), Zod, and Vitest. Simulated today is Monday, 11 January 2027, configured in one place in `src/lib/config.ts`."*

## 0:30 – 1:45 · Operations Console & Part 2 (9 am Top 10)
- Point out the KPI strip (`Open`, `Late`, `At risk`, `On hold`, `Delivered`).
- Stay on **9 am Top 10**: explain why `PT-1001` is #1 (2 wd overdue, 8 wd stalled in Submitted), why `PT-1005` (`DELIVERED`) and `PT-1004`/`PT-1009` (`ON_HOLD`) are excluded, and click **Review 2 on hold (1 missing reason)** to show `PT-1009`.
- Switch to **All orders**, filter **Late or at risk**, and show the **Possible duplicate** badge on `PT-1007` and `PT-1008`, plus the weekend-received info on `PT-1006`.

## 1:45 – 2:30 · Transitions, Rules & Audit History
- Open `PT-1003` (Mei Tanaka). Notice email was normalized cleanly from `"Mei.Tanaka@Example.com "`.
- Type your name, try **Put on hold** with an empty reason → show inline validation error.
- Put it on hold with a real reason → show it switches to `ON_HOLD` and logs the event with timestamp and actor name.
- Click **Take off hold** → returns strictly to `RECEIVED` (`heldFrom`), logged again.
- Briefly run a `curl` or mention `npm run smoke` rejecting illegal skips (`RECEIVED -> SUBMITTED` → `409`) and advancing delivered `PT-1005` → `409`.

## 2:30 – 3:05 · Customer Status Portal (`/track`)
- Look up `PT-1003` with messy email `"Mei.Tanaka@Example.com "` → show plain-language 5-step progress rail.
- Look up `PT-1004` (`lucas.pereira@example.com`, which has internal hold reason `"Passport scan unreadable"`) → point out it says only *"Action needed — check your email"* with **zero internal notes, actor names, or history**.
- Try wrong email → generic `404` message.

## 3:05 – 4:00 · Proudest Piece of Code (`src/lib/order-rules.ts` + `src/lib/working-days.ts`)
- Open `src/lib/order-rules.ts` (`applyOrderTransition`) and `src/lib/working-days.ts` (`addWorkingDays`).
- Explain:
  1. Pure UTC `YYYY-MM-DD` calendar arithmetic prevents timezone bugs (like midnight IST shifting `2027-01-11` to `2027-01-10`).
  2. One pure state-machine function enforces every rule identically for both UI and direct API calls, running inside `prisma.$transaction` with the audit event write so state and history can never drift apart.
- Mention **Prisma** was the new tool learned for this task, and note one honest next step (swapping SQLite → Postgres + Redis rate limiting for multi-instance production).
