# UI / UX Design Brief — PaperTrail

## 1. Visual Direction
**Civic-ledger clarity.** PaperTrail handles official government documents for visas and jobs — the interface should feel calm, authoritative, fast to scan, and trustworthy, like a well-organized consular desk rather than a flashy dark dashboard or generic card soup.

## 2. Color Tokens
| Token | Hex | Role |
| --- | --- | --- |
| `--paper` | `#F8FAFC` | Crisp light-slate page background |
| `--surface` | `#FFFFFF` | Primary table, panel, and lookup sheet surface |
| `--ink` | `#0F172A` | Primary headings and body text |
| `--muted` | `#475569` | Secondary labels and timestamps |
| `--cobalt` | `#1D4ED8` | Primary interactive actions and active rail progress |
| `--border` | `#CBD5E1` | Hairline ledger dividers and input borders |

Semantic health badges pair **color + clear text + distinct dot/icon** (never color alone):
- Late: `#B91C1C` on `#FEF2F2` (border `#FECACA`)
- At risk: `#B45309` on `#FFFBEB` (border `#FDE68A`)
- On hold: `#6D28D9` on `#F5F3FF` (border `#DDD6FE`)
- On track: `#0F766E` on `#F0FDFA` (border `#99F6E4`)
- Delivered: `#15803D` on `#F0FDF4` (border `#BBF7D0`)

## 3. Typography
- **UI & Headings**: `Plus Jakarta Sans` (400, 500, 600, 700) via `next/font/google`
- **References & Dates**: `JetBrains Mono` (400, 500) with `tabular-nums` strictly on `PT-xxxx` IDs and ISO dates
- Sentence case labels (avoiding tracked-out all-caps eyebrows).

## 4. Layout Sketches
### Operations Console (`/`)
```
+-------------------------------------------------------------------+
| PaperTrail   [Today: Mon 11 Jan 2027]          [Customer Portal]  |
+-------------------------------------------------------------------+
|  Open: 11   |  Late: 2   |  At risk: 3  |  On hold: 2 | Done: 1   |
+-------------------------------------------------------------------+
|  [ 9 am Top 10 ]  [ All orders ]   Stage: [All v]  Search [___]   |
|  ! Notice: 1 held order missing reason (PT-1009) · 1 dup pair     |
+-------------------------------------------------------------------+
|  #  Ref      Customer / Service     Stage       Due     Status    |
|  1  PT-1001  Asha Menon · Police    Submitted   Jan 8   Late      |
|              Why: 1 wd overdue · stalled 8 wd                     |
+-------------------------------------------------------------------+
```

### Customer Status Page (`/track`)
```
+-------------------------------------------------------------------+
| PaperTrail                                  [Operations Console]  |
+-------------------------------------------------------------------+
|               Track your document order                           |
|       +-----------------------------------------------+           |
|       | Order reference  [ PT-1001                  ] |           |
|       | Email address    [ asha.menon@example.com   ] |           |
|       |                  [ Check status             ] |           |
|       +-----------------------------------------------+           |
|       | Plain-language summary + 5-step progress rail |           |
|       +-----------------------------------------------+           |
+-------------------------------------------------------------------+
```

## 5. UX & Accessibility Floor
- Responsive down to 375px mobile (table switches to clean stacked rows / horizontal scroll container without clipping).
- Explicit `<label>` tags on every form input and `<select>`.
- Clear visible focus rings (`focus-visible:ring-2`).
- Loading skeletons (`loading.tsx`), disabled pending states on action buttons, inline error messages with actionable wording, and empty states when filters match zero orders.
- Respects `prefers-reduced-motion`.
