# App Flow — PaperTrail Order Tracker

## 1. Routes & Navigation
- `/` — **Operations Console**
  - Header: PaperTrail wordmark · Reference date pill (`Today: Mon 11 Jan 2027`) · Link to **Track an order** (`/track`)
  - Summary KPI strip (clickable filters): Open · Late · At risk · On hold · Delivered
  - Mode switch: **9 am Top 10** (Part 2 focus queue) vs **All orders**
  - Filters: Stage dropdown · Health filter (`All`, `Late`, `At risk`, `Late or at risk`, `On track`, `On hold`, `Delivered`) · Reference/name search
  - Compact callout when orders are `ON_HOLD` with missing reasons or flagged as possible duplicates
  - Clicking an order row navigates to `/orders/[reference]`
- `/orders/[reference]` — **Order Detail & Audit History**
  - Order header: reference, customer name, normalized email, service, SLA due date, `neededBy`, health badge, warnings (possible duplicate, missing hold reason, weekend received, tighter customer deadline)
  - 5-stage progress rail (highlighting `heldFrom` if currently `ON_HOLD`)
  - Action panel (typed actor name required for every change):
    - If linear stage `< DELIVERED`: **Move to [next stage]** button
    - If not `DELIVERED` and not `ON_HOLD`: **Put on hold** form (requires non-empty reason)
    - If `ON_HOLD`: **Take off hold (return to [heldFrom])** button
    - If `DELIVERED`: read-only completed state
  - Audit timeline table: timestamp, actor, action, stage transition, reason
  - Back link to `/`
- `/track` — **Customer Status Portal**
  - Calm centered lookup card: Order reference + Email inputs + **Check status** button
  - On match: plain-language status summary, 5-step progress rail, expected completion date, simple next-step reassurance (never leaks internal `holdReason`, actor names, or history)
  - On mismatch: neutral message (*"We couldn't find an order matching that reference and email. Double-check both and try again."*)
  - Rate-limit / API error states with clear recovery message

## 2. State Machine Diagram
```mermaid
stateDiagram-v2
  [*] --> RECEIVED
  RECEIVED --> DOCS_CHECKED : advance
  DOCS_CHECKED --> SUBMITTED : advance
  SUBMITTED --> ISSUED : advance
  ISSUED --> DELIVERED : advance
  DELIVERED --> [*]

  RECEIVED --> ON_HOLD : hold (reason required)
  DOCS_CHECKED --> ON_HOLD : hold (reason required)
  SUBMITTED --> ON_HOLD : hold (reason required)
  ISSUED --> ON_HOLD : hold (reason required)

  ON_HOLD --> RECEIVED : resume (if heldFrom=RECEIVED)
  ON_HOLD --> DOCS_CHECKED : resume (if heldFrom=DOCS_CHECKED)
  ON_HOLD --> SUBMITTED : resume (if heldFrom=SUBMITTED)
  ON_HOLD --> ISSUED : resume (if heldFrom=ISSUED)
```

## 3. User Journeys
1. **Ops lead at 9 am**: Opens `/` → defaults to **All orders** or switches straight to **9 am Top 10** → sees ranked 10 orders with reason chips (e.g., `3d overdue`, `Customer needs Jan 14`) plus a held-blocker notice mentioning `PT-1009` → clicks top row → types name → advances stage or resolves hold → history logs immediately.
2. **Ops specialist filtering late orders**: Filters `Late or at risk` → sees exact overdue/due-soon orders → verifies `PT-1007` and `PT-1008` carry a "Possible duplicate" badge.
3. **Customer checking progress**: Clicks **Track an order** → enters `PT-1003` and `Mei.Tanaka@Example.com ` (messy casing/space) → server normalizes email → returns friendly status.
4. **Direct API rule-breaker**: Calls `POST /api/orders/PT-1003/transition` with `action: "hold"` and blank reason → rejected with `400`. Calls `advance` on `PT-1005` (`DELIVERED`) → rejected with `409`. Calls `advance` on `PT-1004` (`ON_HOLD`) → rejected with `409`.
