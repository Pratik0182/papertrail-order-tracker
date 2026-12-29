# 20-Point Pre-Deployment Audit Checklist

Checklist derived from the pre-deploy audit reference reviewed before shipping PaperTrail. Every item is marked **Pass**, **Partial (documented)**, or **N/A** honestly.

| # | Check | Status | PaperTrail Evidence |
| --- | --- | --- | --- |
| 1 | Audit environment variables | Pass | `.env.example` documents `DATABASE_URL` and `APP_TODAY`; defaults safely in `src/lib/config.ts` and `scripts/setup.mjs`. |
| 2 | Remove exposed secrets | Pass | `.gitignore` excludes `.env*` and `prisma/*.db*`; zero hardcoded tokens or credentials in repo. |
| 3 | Review authentication | Partial (by spec) | Take-home explicitly states no login is needed for ops; customer lookup requires matching `reference` + normalized `email`. Add SSO/session auth before real production use. |
| 4 | Test authorization / data boundaries | Pass | `toCustomerOrderView()` uses an explicit allowlist; `tests/customer-view.test.ts` and `scripts/smoke.mjs` confirm `holdReason`, `heldFrom`, `stageSince`, email, and actor names never leak. |
| 5 | Validate user input | Pass | All query params, route params, and POST bodies validated with `zod` (`src/lib/validation.ts`), tested in `tests/validation.test.ts`. |
| 6 | Add rate limiting | Pass (single-instance) | Sliding-window limiter in `src/lib/rate-limit.ts` protects `/api/customer/lookup` (20 req/min/IP) and transitions (60 req/min/IP). Swap to Upstash Redis for multi-instance production. |
| 7 | Secure file uploads | N/A | No file upload feature is in scope. |
| 8 | Configure security headers | Pass | `next.config.ts` sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, and `Content-Security-Policy`; disables `X-Powered-By`. |
| 9 | Check dependency vulnerabilities | Checked (documented) | `npm audit --omit=dev` shows **0 runtime app vulnerabilities** (`next`, `react`, `zod`, `lucide-react`, `@prisma/client` clean). 4 transitive advisories (`deepmerge-ts`, `effect`) live inside `prisma@6.19.3`'s `@prisma/config` dev CLI; deferred upgrading because auto-fix jumps to breaking `prisma@8.0.1`. |
| 10 | Review database permissions / queries | Pass | Parameterized Prisma Client queries only; explicit `select` objects (`ORDER_SELECT`, `EVENT_SELECT`); atomic `$transaction` on mutations. |
| 11 | Add error monitoring | Partial | `src/app/error.tsx` catches UI errors cleanly; API routes log structured context and return safe generic messages (no stack traces). Add Sentry/OpenTelemetry in production. |
| 12 | Test mobile responsiveness | Pass | Desktop ledger table switches to stacked order cards under `md`; forms stack cleanly at 375px. |
| 13 | Fix accessibility issues | Pass | Semantic landmarks, `<label>` on every control, `role="alert"` / `role="status"` / `aria-live="polite"`, keyboard focus rings, color+icon+text status badges, `prefers-reduced-motion`. |
| 14 | Optimize loading performance | Pass | Server Components load DB queries directly on `/` and `/orders/[reference]`; indexes on `Order.reference`, `Order.stage`, `Order.emailNormalized`, and `OrderEvent(orderId, createdAt)`. |
| 15 | Add loading states | Pass | `src/app/loading.tsx` skeleton + disabled button spinner states on transitions and customer lookup. |
| 16 | Handle failed API requests | Pass | Inline error banners on network failures, `400` validation errors, `409` rule violations, `404` mismatches, and `429` rate limits. |
| 17 | Test payment webhooks | N/A | No payment system is in scope. |
| 18 | Configure database backups | Documented | SQLite file (`prisma/dev.db`) can be backed up via `sqlite3 .backup` or reset cleanly via `npm run db:reset`; idempotent seed restores baseline data. |
| 19 | Set up a rollback plan | Documented | Revert to previous Git commit/tag and run `npm run build`; on Vercel/managed host, roll back to the previous deployment snapshot. |
| 20 | Run a production smoke test | Pass | `npm run smoke` (`scripts/smoke.mjs`) verifies `/api/health`, HTML routes, security headers, illegal API transitions, messy email lookup, privacy boundary, and mismatch `404`. |
