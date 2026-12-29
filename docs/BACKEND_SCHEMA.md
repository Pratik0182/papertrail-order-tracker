# Backend Schema — PaperTrail Order Tracker

## 1. Entity-Relationship Diagram
```mermaid
erDiagram
  ORDER ||--o{ ORDER_EVENT : "has history"

  ORDER {
    string id PK "cuid"
    string reference UK "e.g. PT-1001"
    string customerName
    string emailNormalized "trimmed + lowercased"
    string emailOriginal "raw input from source"
    string service "POLICE_CERT | APOSTILLE | FINGERPRINT"
    string receivedOn "YYYY-MM-DD"
    string stage "RECEIVED | DOCS_CHECKED | SUBMITTED | ISSUED | DELIVERED | ON_HOLD"
    string stageSince "YYYY-MM-DD"
    string neededBy "YYYY-MM-DD nullable"
    string heldFrom "Stage nullable"
    string holdReason "string nullable"
    datetime createdAt
    datetime updatedAt
  }

  ORDER_EVENT {
    string id PK "cuid"
    string orderId FK
    string action "SEEDED | ADVANCE | HOLD | RESUME"
    string fromStage "nullable"
    string toStage
    string reason "nullable"
    string actorName "typed staff name"
    datetime createdAt
  }
```

## 2. Design Notes
- Dates (`receivedOn`, `stageSince`, `neededBy`) are stored as **`YYYY-MM-DD` strings** rather than JS `DateTime` timestamps to prevent local-timezone shifting bugs (e.g., midnight IST vs UTC turning `2027-01-11` into `2027-01-10`).
- SQLite does not support native Prisma enums in all configurations, so `service`, `stage`, `heldFrom`, and `action` are stored as `String` columns and strictly validated at the domain layer (`zod` + TypeScript literal union types) and seeded cleanly.
- Indexes:
  - `Order.reference` (`@unique`)
  - `Order.stage`
  - `Order.emailNormalized`
  - `OrderEvent.orderId` + `OrderEvent.createdAt`
- **Atomicity**: Every state mutation executes inside `prisma.$transaction`, updating `Order` and inserting `OrderEvent` together.
- **Idempotent Seeding**: `prisma/seed.ts` reads `data/orders.json`, normalizes `emailNormalized` (`trim().toLowerCase()`), preserves `emailOriginal` for traceability, upserts each order by `reference`, and inserts an initial `SEEDED` event only when the order has no events yet — safe to re-run repeatedly without duplicating rows.

## 3. Customer Lookup Data Boundary
Never return raw Prisma `Order` objects to `/track`. `toCustomerOrderView()` explicitly picks:
- `reference`
- `serviceLabel`
- `statusLabel` (plain English)
- `statusSummary` (reassuring customer-facing sentence)
- `stepIndex` (`0..4` matching the 5-step rail, based on `heldFrom` when on hold)
- `isOnHold` (`boolean`)
- `isDelivered` (`boolean`)
- `expectedDueDate` (`YYYY-MM-DD`)
- `neededBy` (`YYYY-MM-DD | null`)
- `lastUpdatedDate` (`YYYY-MM-DD` — date only, no staff names)

Excluded: `id`, `emailNormalized`, `emailOriginal`, `holdReason`, `heldFrom`, `stageSince`, `events`, `actorName`, duplicate flags, data warnings, priority score.
