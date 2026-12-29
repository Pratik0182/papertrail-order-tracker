"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ListFilter,
  PauseCircle,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import { ALL_STAGES, STAGE_LABELS, type OrderStage } from "@/lib/config";
import { formatShortDate } from "@/lib/working-days";
import { HealthBadge, StagePill } from "./StatusBadges";

export interface ClientOrderRow {
  reference: string;
  customerName: string;
  emailNormalized: string;
  serviceLabel: string;
  serviceShortLabel: string;
  receivedOn: string;
  stageCode: OrderStage;
  stageLabel: string;
  stageSince: string;
  neededBy: string | null;
  heldFromLabel: string | null;
  holdReason: string | null;
  slaWorkingDays: number;
  slaDueDate: string;
  workingDaysToDue: number;
  workingDaysInStage: number;
  health: "LATE" | "AT_RISK" | "ON_TRACK" | "DELIVERED";
  isOnHold: boolean;
  isDelivered: boolean;
  isLateOrAtRisk: boolean;
  warnings: Array<{ code: string; label: string; severity: "warning" | "info" }>;
  priority: {
    rank: number;
    score: number;
    reasons: string[];
  } | null;
}

export interface OpsConsoleProps {
  orders: ClientOrderRow[];
  heldOrders: ClientOrderRow[];
  counts: {
    total: number;
    open: number;
    late: number;
    atRisk: number;
    lateOrAtRisk: number;
    onHold: number;
    onTrack: number;
    delivered: number;
    duplicateOrders: number;
    missingHoldReason: number;
  };
}

type HealthFilter =
  | "ALL"
  | "LATE_OR_AT_RISK"
  | "LATE"
  | "AT_RISK"
  | "ON_TRACK"
  | "ON_HOLD"
  | "DELIVERED";

function formatDueDelta(order: ClientOrderRow): string {
  if (order.isDelivered) {
    return `Completed ${formatShortDate(order.stageSince)}`;
  }
  const d = order.workingDaysToDue;
  if (d < 0) {
    const abs = Math.abs(d);
    return `${abs} wd overdue`;
  }
  if (d === 0) return "Due today";
  if (d === 1) return "Due in 1 wd";
  return `Due in ${d} wd`;
}

export function OpsConsole({ orders, heldOrders, counts }: OpsConsoleProps) {
  const [view, setView] = useState<"top10" | "all">("top10");
  const [stageFilter, setStageFilter] = useState<string>("ALL");
  const [healthFilter, setHealthFilter] = useState<HealthFilter>("ALL");
  const [query, setQuery] = useState("");

  const hasActiveFilters =
    stageFilter !== "ALL" || healthFilter !== "ALL" || query.trim().length > 0;

  const filteredOrders = useMemo(() => {
    const base =
      view === "top10"
        ? orders
            .filter((o) => o.priority !== null)
            .sort((a, b) => (a.priority?.rank ?? 99) - (b.priority?.rank ?? 99))
        : [...orders].sort((a, b) => {
            if (a.isDelivered !== b.isDelivered) return a.isDelivered ? 1 : -1;
            return a.slaDueDate.localeCompare(b.slaDueDate) || a.reference.localeCompare(b.reference);
          });

    const needle = query.trim().toLowerCase();
    return base.filter((o) => {
      if (stageFilter !== "ALL" && o.stageCode !== stageFilter) return false;
      if (healthFilter === "LATE" && o.health !== "LATE") return false;
      if (healthFilter === "AT_RISK" && o.health !== "AT_RISK") return false;
      if (healthFilter === "LATE_OR_AT_RISK" && !o.isLateOrAtRisk) return false;
      if (healthFilter === "ON_TRACK" && (o.health !== "ON_TRACK" || o.isOnHold)) return false;
      if (healthFilter === "ON_HOLD" && !o.isOnHold) return false;
      if (healthFilter === "DELIVERED" && !o.isDelivered) return false;
      if (needle) {
        const hay = `${o.reference} ${o.customerName} ${o.emailNormalized} ${o.serviceLabel}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }, [orders, view, stageFilter, healthFilter, query]);

  function applyQuickHealth(next: HealthFilter) {
    setView("all");
    setHealthFilter((current) => (current === next ? "ALL" : next));
    setStageFilter("ALL");
  }

  function clearFilters() {
    setStageFilter("ALL");
    setHealthFilter("ALL");
    setQuery("");
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Operations queue
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track SLA targets in working days (Mon–Fri), resolve holds, and focus your morning queue.
          </p>
        </div>
      </div>

      {/* KPI summary strip */}
      <section aria-label="Order summary" className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        <button
          type="button"
          onClick={() => {
            setView("all");
            setHealthFilter("ALL");
            setStageFilter("ALL");
          }}
          className={`rounded-lg border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cobalt)] ${
            view === "all" && healthFilter === "ALL" && stageFilter === "ALL"
              ? "border-[var(--cobalt)] bg-blue-50/50"
              : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <p className="text-xs font-medium text-slate-600">Open orders</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {counts.open}
          </p>
        </button>

        <button
          type="button"
          onClick={() => applyQuickHealth("LATE")}
          className={`rounded-lg border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cobalt)] ${
            healthFilter === "LATE"
              ? "border-red-500 bg-red-50"
              : "border-slate-200 bg-white hover:border-red-200"
          }`}
        >
          <p className="text-xs font-medium text-red-700">Late</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-red-700">
            {counts.late}
          </p>
        </button>

        <button
          type="button"
          onClick={() => applyQuickHealth("AT_RISK")}
          className={`rounded-lg border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cobalt)] ${
            healthFilter === "AT_RISK"
              ? "border-amber-500 bg-amber-50"
              : "border-slate-200 bg-white hover:border-amber-200"
          }`}
        >
          <p className="text-xs font-medium text-amber-800">At risk (0–2 wd)</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-amber-800">
            {counts.atRisk}
          </p>
        </button>

        <button
          type="button"
          onClick={() => applyQuickHealth("ON_HOLD")}
          className={`rounded-lg border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cobalt)] ${
            healthFilter === "ON_HOLD"
              ? "border-violet-500 bg-violet-50"
              : "border-slate-200 bg-white hover:border-violet-200"
          }`}
        >
          <p className="text-xs font-medium text-violet-800">On hold</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-violet-800">
            {counts.onHold}
          </p>
        </button>

        <button
          type="button"
          onClick={() => applyQuickHealth("DELIVERED")}
          className={`col-span-2 rounded-lg border px-4 py-3 text-left transition-colors sm:col-span-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cobalt)] ${
            healthFilter === "DELIVERED"
              ? "border-green-500 bg-green-50"
              : "border-slate-200 bg-white hover:border-green-200"
          }`}
        >
          <p className="text-xs font-medium text-green-800">Delivered</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-green-800">
            {counts.delivered}
          </p>
        </button>
      </section>

      {/* Mode tabs and filters */}
      <section className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Queue view"
            className="inline-flex w-fit rounded-lg border border-slate-200 bg-slate-50 p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={view === "top10"}
              onClick={() => setView("top10")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cobalt)] ${
                view === "top10"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Sparkles className="h-4 w-4 text-[var(--cobalt)]" aria-hidden="true" />
              9 am Top 10
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "all"}
              onClick={() => setView("all")}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cobalt)] ${
                view === "all"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <ListFilter className="h-4 w-4" aria-hidden="true" />
              All orders ({counts.total})
            </button>
          </div>

          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <div className="relative">
              <label htmlFor="order-search" className="sr-only">
                Search orders
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-2.5 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="order-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search ref or name..."
                className="w-full rounded-md border border-slate-300 bg-white py-1.5 pr-3 pl-8 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:border-[var(--cobalt)] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-blue-100 sm:w-60"
              />
            </div>

            <div>
              <label htmlFor="stage-filter" className="sr-only">
                Filter by stage
              </label>
              <select
                id="stage-filter"
                value={stageFilter}
                onChange={(e) => setStageFilter(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus-visible:border-[var(--cobalt)] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-blue-100 sm:w-auto"
              >
                <option value="ALL">All stages</option>
                {ALL_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {STAGE_LABELS[stage]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="health-filter" className="sr-only">
                Filter by status
              </label>
              <select
                id="health-filter"
                value={healthFilter}
                onChange={(e) => setHealthFilter(e.target.value as HealthFilter)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus-visible:border-[var(--cobalt)] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-blue-100 sm:w-auto"
              >
                <option value="ALL">All statuses</option>
                <option value="LATE_OR_AT_RISK">
                  Late or at risk ({counts.lateOrAtRisk})
                </option>
                <option value="LATE">Late ({counts.late})</option>
                <option value="AT_RISK">At risk ({counts.atRisk})</option>
                <option value="ON_TRACK">On track ({counts.onTrack})</option>
                <option value="ON_HOLD">On hold ({counts.onHold})</option>
                <option value="DELIVERED">Delivered ({counts.delivered})</option>
              </select>
            </div>

            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear
              </button>
            ) : null}
          </div>
        </div>

        {/* Context notice for Part 2 & untidy data */}
        {view === "top10" ? (
          <div className="flex flex-col gap-2 rounded-md border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 text-sm text-slate-800 sm:flex-row sm:items-center sm:justify-between">
            <p>
              Showing the highest-priority actionable orders ranked by SLA lateness, tight customer deadlines, and stalled time in stage. Delivered and on-hold orders are excluded from the 10 slots.
            </p>
            {heldOrders.length > 0 ? (
              <button
                type="button"
                onClick={() => applyQuickHealth("ON_HOLD")}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-violet-200 bg-white px-2.5 py-1 text-xs font-semibold text-violet-800 hover:bg-violet-50"
              >
                <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Review {heldOrders.length} on hold
                {counts.missingHoldReason > 0
                  ? ` (${counts.missingHoldReason} missing reason)`
                  : ""}
              </button>
            ) : null}
          </div>
        ) : counts.missingHoldReason > 0 || counts.duplicateOrders > 0 ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-md border border-amber-200 bg-amber-50/70 px-3.5 py-2 text-xs font-medium text-amber-900">
            <span className="inline-flex items-center gap-1.5">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Data checks:
            </span>
            {counts.missingHoldReason > 0 ? (
              <span>{counts.missingHoldReason} held order missing a reason</span>
            ) : null}
            {counts.duplicateOrders > 0 ? (
              <span>{counts.duplicateOrders} orders flagged as possible duplicates</span>
            ) : null}
          </div>
        ) : null}
      </section>

      {/* Ledger table (desktop) + stacked cards (mobile) */}
      <section aria-label="Orders list" className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {filteredOrders.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">No orders match these filters.</p>
            <p className="mt-1 text-sm text-slate-500">
              Try clearing your filters or switching to All orders.
            </p>
            <div className="mt-4 flex justify-center gap-2">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="rounded-md bg-[var(--cobalt)] px-3.5 py-1.5 text-sm font-medium text-white hover:bg-[var(--cobalt-hover)]"
                >
                  Clear filters
                </button>
              ) : null}
              {view === "top10" ? (
                <button
                  type="button"
                  onClick={() => setView("all")}
                  className="rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  View all orders
                </button>
              ) : null}
            </div>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    {view === "top10" ? (
                      <th scope="col" className="w-12 py-3 pl-4 pr-2">
                        Rank
                      </th>
                    ) : null}
                    <th scope="col" className="py-3 px-4">
                      Order
                    </th>
                    <th scope="col" className="py-3 px-4">
                      Customer and service
                    </th>
                    <th scope="col" className="py-3 px-4">
                      Stage
                    </th>
                    <th scope="col" className="py-3 px-4">
                      SLA due
                    </th>
                    <th scope="col" className="py-3 px-4">
                      Status
                    </th>
                    <th scope="col" className="py-3 pl-4 pr-4 text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.map((order) => {
                    const rowWarnings = order.warnings.filter((w) => w.severity === "warning");
                    return (
                      <tr
                        key={order.reference}
                        className="align-top transition-colors hover:bg-slate-50/80"
                      >
                        {view === "top10" ? (
                          <td className="py-3.5 pl-4 pr-2">
                            <span className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-slate-50 font-mono text-xs font-semibold tabular-nums text-slate-800">
                              {order.priority?.rank}
                            </span>
                          </td>
                        ) : null}
                        <td className="whitespace-nowrap py-3.5 px-4">
                          <Link
                            href={`/orders/${order.reference}`}
                            className="font-mono text-sm font-medium text-[var(--cobalt)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cobalt)]"
                          >
                            {order.reference}
                          </Link>
                          <p className="mt-0.5 text-xs text-slate-500">
                            In {formatShortDate(order.receivedOn)}
                          </p>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-medium text-slate-900">{order.customerName}</p>
                          <p className="text-xs text-slate-600">{order.serviceLabel}</p>
                          {view === "top10" && order.priority ? (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {order.priority.reasons.map((reason) => (
                                <span
                                  key={reason}
                                  className="rounded border border-blue-100 bg-blue-50 px-1.5 py-0.5 text-[11px] font-medium text-blue-800"
                                >
                                  {reason}
                                </span>
                              ))}
                            </div>
                          ) : rowWarnings.length > 0 ? (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {rowWarnings.map((w) => (
                                <span
                                  key={w.code}
                                  className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-900"
                                >
                                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                  {w.label}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap py-3.5 px-4">
                          <StagePill stage={order.stageCode} />
                          {order.isOnHold && order.heldFromLabel ? (
                            <p className="mt-1 text-xs text-slate-500">
                              From {order.heldFromLabel}
                            </p>
                          ) : (
                            <p className="mt-1 text-xs text-slate-500">
                              {order.workingDaysInStage} wd in stage
                            </p>
                          )}
                        </td>
                        <td className="whitespace-nowrap py-3.5 px-4">
                          <p className="font-mono text-xs font-medium tabular-nums text-slate-900">
                            {formatShortDate(order.slaDueDate)}
                          </p>
                          <p
                            className={`mt-0.5 text-xs ${
                              order.health === "LATE"
                                ? "font-medium text-red-700"
                                : order.health === "AT_RISK"
                                  ? "font-medium text-amber-800"
                                  : "text-slate-500"
                            }`}
                          >
                            {formatDueDelta(order)}
                          </p>
                          {order.neededBy ? (
                            <p className="mt-0.5 text-[11px] text-slate-500">
                              Needs by {formatShortDate(order.neededBy)}
                            </p>
                          ) : null}
                        </td>
                        <td className="whitespace-nowrap py-3.5 px-4">
                          <HealthBadge health={order.health} isOnHold={order.isOnHold} />
                        </td>
                        <td className="py-3.5 pl-4 pr-4 text-right">
                          <Link
                            href={`/orders/${order.reference}`}
                            className="inline-flex items-center rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cobalt)]"
                          >
                            Open
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile stacked layout */}
            <ul className="divide-y divide-slate-200 md:hidden">
              {filteredOrders.map((order) => (
                <li key={order.reference} className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        {view === "top10" && order.priority ? (
                          <span className="inline-flex h-5 w-5 items-center justify-center rounded bg-slate-100 font-mono text-[11px] font-semibold text-slate-800">
                            {order.priority.rank}
                          </span>
                        ) : null}
                        <Link
                          href={`/orders/${order.reference}`}
                          className="font-mono text-sm font-semibold text-[var(--cobalt)] hover:underline"
                        >
                          {order.reference}
                        </Link>
                      </div>
                      <p className="mt-0.5 text-sm font-medium text-slate-900">
                        {order.customerName}
                      </p>
                      <p className="text-xs text-slate-600">{order.serviceLabel}</p>
                    </div>
                    <HealthBadge health={order.health} isOnHold={order.isOnHold} />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                    <StagePill stage={order.stageCode} />
                    <span>Due {formatShortDate(order.slaDueDate)}</span>
                    <span className={order.health === "LATE" ? "font-medium text-red-700" : ""}>
                      {formatDueDelta(order)}
                    </span>
                  </div>

                  {view === "top10" && order.priority ? (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {order.priority.reasons.map((reason) => (
                        <span
                          key={reason}
                          className="rounded border border-blue-100 bg-blue-50 px-1.5 py-0.5 text-[11px] font-medium text-blue-800"
                        >
                          {reason}
                        </span>
                      ))}
                    </div>
                  ) : null}

                  <div className="mt-3">
                    <Link
                      href={`/orders/${order.reference}`}
                      className="inline-flex w-full items-center justify-center rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                    >
                      Open order
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
