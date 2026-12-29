# Product Requirements Document (PRD) — PaperTrail Order Tracker

## 1. Overview
PaperTrail helps people obtain official international documents (police certificates, apostilles, fingerprinting) for jobs and visas abroad. Today the operations team tracks orders in a spreadsheet, which causes two problems:
1. Late or at-risk orders are noticed too late.
2. Customers repeatedly email to ask for status updates.

This app replaces the spreadsheet with a lightweight operations console, a rule-enforced backend API, an audit log, and a plain-language customer status portal.

## 2. Reference Date
- Simulated "today" is **Monday, 11 January 2027** (`2027-01-11`), configured in **one place** (`src/lib/config.ts`, overridable via `APP_TODAY` env var) so results are reproducible and easy to change.

## 3. Core Services & SLA Targets
Working days are Monday–Friday; public holidays are ignored. **Day 1** is the first working day strictly after `receivedOn`.

| Service Code | Label | SLA Target (Working Days) |
| --- | --- | --- |
| `POLICE_CERT` | Police certificate | 10 |
| `APOSTILLE` | Apostille | 7 |
| `FINGERPRINT` | Fingerprinting | 3 |

## 4. Lifecycle & Business Rules
Five linear stages: `RECEIVED` → `DOCS_CHECKED` → `SUBMITTED` → `ISSUED` → `DELIVERED`.

- Advance **one stage at a time** only; skipping stages or moving backward is rejected server-side.
- Put **On hold** (`ON_HOLD`) from any stage except `DELIVERED`. A non-empty `reason` is required.
- **Resume** from `ON_HOLD` returns the order strictly to `heldFrom` (the stage it left).
- **Delivered** (`DELIVERED`) is terminal: no further advance or hold.
- Every state change records: order reference, action, previous/new stage, optional reason, actor name (typed, no login required), and timestamp.

## 5. Health Status Definitions
Computed dynamically from `slaDueDate` relative to `APP_TODAY`:
- **Delivered**: stage is `DELIVERED`.
- **Late**: `slaDueDate < today` and stage is not `DELIVERED`.
- **At risk**: not delivered, not late, and `slaDueDate` is today or within the next 2 working days (`today` through `addWorkingDays(today, 2)`).
- **On track**: all other open orders.
- **On hold**: tracked as a stage AND still computes underlying SLA health so late held orders are never invisible.

## 6. Product Choices for Ambiguous Rules & Untidy Data
| Ambiguity / Untidy Row | Decision | Rationale |
| --- | --- | --- |
| `PT-1003` email `"Mei.Tanaka@Example.com "` | Trim & lowercase on seed and lookup; preserve display name | Prevents lookup misses caused by stray whitespace or casing. |
| `PT-1006` received Sat `2027-01-02` | Rule says Day 1 is the first working day after `receivedOn` → Mon `2027-01-04`. Flagged with a `weekend_received` info badge. | Consistent calendar rule; avoids special-casing Saturday orders. |
| `PT-1007` & `PT-1008` identical details | Import **both** rows; never drop real-looking orders silently. Surface a **"Possible duplicate"** warning badge matching `(normalizedEmail, service, receivedOn)`. | In real ops, duplicate rows may be two siblings or an accidental double-entry — a human must decide. |
| `PT-1009` is `ON_HOLD` with `holdReason: null` | Import as-is so seed matches source data; display **"Missing hold reason"** warning badge. Enforce non-empty reason strictly on all *new* holds made through the app/API. | Never invent fake reasons for historical data, yet prevent future bad state. |
| `PT-1011` `neededBy: 2027-01-14` < SLA due `2027-01-22` | Show both `slaDueDate` and `neededBy`; surface a **"Customer deadline earlier than SLA"** flag and let Part 2 factor it in with a visible reason chip. | Operations should know when a customer expects a document sooner than standard turnaround. |
| `ON_HOLD` SLA clock | Do **not** pause the SLA clock during holds; keep computing original due date and show held duration separately. | Matches the literal spec ("Late: the due date has passed and the order isn't delivered") and avoids hiding stalled holds. |
| Customer privacy | `/api/customer/lookup` uses an **explicit allowlist** returning only: reference, service label, friendly stage label, plain-language summary, 5-step progress position, expected due date (or delivered date), generic on-hold guidance, and `neededBy` if present. **Hidden:** `holdReason`, `stageSince`, `heldFrom`, internal notes, actor names, history logs, duplicate/data warnings, email. | Protects internal operational context and prevents leaking other customers' records or staff details. |

## 7. Part 2 — "9 am: Which 10 of 40 Open Orders?"
Add a **9 am Focus Queue (Top 10)** mode to the operations console. It ranks **actionable open orders** (excludes `DELIVERED` and `ON_HOLD`, while showing a compact blocker callout for held orders, especially missing hold reasons) using a transparent, deterministic score combining:
1. SLA lateness / days remaining
2. Customer `neededBy` urgency (when tighter than SLA)
3. Stage aging (stalled >2 working days in current stage)
4. Deterministic tie-breakers (`effectiveDueDate`, `stageSince`, `reference`)

Each row displays the score and plain reason chips (e.g., *"3 working days overdue"*, *"Customer needs by Jan 14"*).

## 8. Out of Scope (Honest Boundaries)
- Login/authentication (explicitly not required)
- File uploads (e.g., passport scans)
- Payments / webhooks
- Email/SMS notifications
- Public holiday calendars
