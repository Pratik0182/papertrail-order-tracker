"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  History,
  Info,
  Loader2,
  PauseCircle,
  PlayCircle,
} from "lucide-react";
import {
  LINEAR_STAGES,
  STAGE_LABELS,
  type HealthStatus,
  type LinearStage,
  type OrderStage,
} from "@/lib/config";
import { formatDisplayDate } from "@/lib/working-days";
import { HealthBadge, StagePill } from "./StatusBadges";
import { StageRail } from "./StageRail";

export interface OrderDetailDTO {
  reference: string;
  customerName: string;
  emailNormalized: string;
  emailOriginal: string;
  serviceLabel: string;
  receivedOn: string;
  stageCode: OrderStage;
  stageLabel: string;
  stageSince: string;
  neededBy: string | null;
  heldFromCode: LinearStage | null;
  heldFromLabel: string | null;
  holdReason: string | null;
  nextStage: LinearStage | null;
  nextStageLabel: string | null;
  slaWorkingDays: number;
  slaDueDate: string;
  workingDaysToDue: number;
  workingDaysInStage: number;
  health: HealthStatus;
  isOnHold: boolean;
  isDelivered: boolean;
  canAdvance: boolean;
  canHold: boolean;
  canResume: boolean;
  warnings: Array<{ code: string; label: string; severity: "warning" | "info" }>;
}

export interface OrderEventDTO {
  id: string;
  action: string;
  fromStage: string | null;
  toStage: string;
  reason: string | null;
  actorName: string;
  createdAt: string;
}

const RAIL_STEPS = LINEAR_STAGES.map((stage) => ({
  key: stage,
  label: STAGE_LABELS[stage],
}));

function formatStageLabel(stage: string | null): string {
  if (!stage) return "Imported";
  if (stage in STAGE_LABELS) {
    return STAGE_LABELS[stage as OrderStage];
  }
  return stage;
}

function formatEventTimestamp(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  }).format(new Date(iso)) + " UTC";
}

export function OrderDetailClient({
  initialOrder,
  initialEvents,
}: {
  initialOrder: OrderDetailDTO;
  initialEvents: OrderEventDTO[];
}) {
  const [order, setOrder] = useState<OrderDetailDTO>(initialOrder);
  const [events, setEvents] = useState<OrderEventDTO[]>(initialEvents);
  const [actorName, setActorName] = useState("");
  const [holdReason, setHoldReason] = useState("");
  const [showHoldForm, setShowHoldForm] = useState(false);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const activeLinearStage: LinearStage = order.isOnHold
    ? order.heldFromCode ?? "RECEIVED"
    : order.stageCode === "ON_HOLD"
      ? "RECEIVED"
      : order.stageCode;
  const stepIndex = Math.max(0, LINEAR_STAGES.indexOf(activeLinearStage));

  async function runTransition(payload:
    | { action: "ADVANCE"; actorName: string; targetStage?: LinearStage }
    | { action: "HOLD"; actorName: string; reason: string }
    | { action: "RESUME"; actorName: string }) {
    setErrorMsg(null);
    setSuccessMsg(null);

    const trimmedActor = actorName.trim();
    if (!trimmedActor) {
      setErrorMsg("Enter your name first so the audit history records who made this change.");
      return;
    }
    if (payload.action === "HOLD" && !payload.reason.trim()) {
      setErrorMsg("Enter a reason before putting this order on hold.");
      return;
    }

    setPendingAction(payload.action);
    try {
      const response = await fetch(`/api/orders/${order.reference}/transition`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, actorName: trimmedActor }),
      });
      const json = (await response.json()) as {
        error?: string;
        order?: OrderDetailDTO;
        events?: OrderEventDTO[];
      };

      if (!response.ok || !json.order || !json.events) {
        setErrorMsg(json.error ?? "Could not update the order. Please try again.");
        return;
      }

      setOrder(json.order);
      setEvents(json.events);
      setShowHoldForm(false);
      setHoldReason("");

      if (payload.action === "ADVANCE") {
        setSuccessMsg(`Moved to ${json.order.stageLabel}.`);
      } else if (payload.action === "HOLD") {
        setSuccessMsg("Order placed on hold.");
      } else {
        setSuccessMsg(`Order resumed to ${json.order.stageLabel}.`);
      }
    } catch {
      setErrorMsg("Network error while saving this change. Check your connection and retry.");
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cobalt)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to operations queue
        </Link>
      </div>

      {/* Order header */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-mono text-2xl font-bold tracking-tight text-slate-900">
                {order.reference}
              </h1>
              <StagePill stage={order.stageCode} />
              <HealthBadge health={order.health} isOnHold={order.isOnHold} />
            </div>
            <p className="mt-1.5 text-base font-medium text-slate-900">
              {order.customerName}
              <span className="font-normal text-slate-500"> · {order.emailNormalized}</span>
            </p>
            <p className="text-sm text-slate-600">
              {order.serviceLabel} (target: {order.slaWorkingDays} working days)
            </p>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm sm:text-right">
            <div>
              <dt className="text-xs text-slate-500">Received</dt>
              <dd className="font-mono font-medium tabular-nums text-slate-900">
                {formatDisplayDate(order.receivedOn)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">SLA due date</dt>
              <dd
                className={`font-mono font-semibold tabular-nums ${
                  order.health === "LATE"
                    ? "text-red-700"
                    : order.health === "AT_RISK"
                      ? "text-amber-800"
                      : "text-slate-900"
                }`}
              >
                {formatDisplayDate(order.slaDueDate)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Stage since</dt>
              <dd className="font-mono tabular-nums text-slate-800">
                {formatDisplayDate(order.stageSince)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Customer needed by</dt>
              <dd className="font-mono tabular-nums text-slate-800">
                {order.neededBy ? formatDisplayDate(order.neededBy) : "Not specified"}
              </dd>
            </div>
          </dl>
        </div>

        {/* Hold reason & data warnings */}
        {order.isOnHold ? (
          <div className="mt-5 rounded-md border border-violet-200 bg-violet-50 px-4 py-3 text-sm text-violet-950">
            <p className="font-semibold">
              On hold
              {order.heldFromLabel ? ` (paused from ${order.heldFromLabel})` : ""}
            </p>
            <p className="mt-0.5 text-violet-900">
              {order.holdReason
                ? `Reason: ${order.holdReason}`
                : "No hold reason was recorded in the imported data."}
            </p>
          </div>
        ) : null}

        {order.warnings.length > 0 ? (
          <div className="mt-4 flex flex-wrap gap-2">
            {order.warnings.map((w) => (
              <span
                key={w.code}
                className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${
                  w.severity === "warning"
                    ? "border-amber-200 bg-amber-50 text-amber-900"
                    : "border-slate-200 bg-slate-50 text-slate-700"
                }`}
              >
                {w.severity === "warning" ? (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                {w.label}
              </span>
            ))}
          </div>
        ) : null}

        <div className="mt-6 border-t border-slate-100 pt-6">
          <StageRail
            steps={RAIL_STEPS}
            stepIndex={stepIndex}
            isOnHold={order.isOnHold}
            isDelivered={order.isDelivered}
          />
        </div>
      </section>

      {/* State transition controls */}
      <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">Update order</h2>

        {order.isDelivered ? (
          <p className="mt-2 inline-flex items-center gap-2 text-sm text-green-800">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            This order has been delivered and cannot be changed further.
          </p>
        ) : (
          <div className="mt-4 space-y-4">
            <div className="max-w-sm">
              <label
                htmlFor="actor-name"
                className="block text-sm font-medium text-slate-700"
              >
                Your name (recorded in history)
              </label>
              <input
                id="actor-name"
                type="text"
                value={actorName}
                onChange={(e) => setActorName(e.target.value)}
                placeholder="e.g., Priya Sharma"
                maxLength={80}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:border-[var(--cobalt)] focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-blue-100"
              />
            </div>

            {errorMsg ? (
              <div
                role="alert"
                className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
              >
                {errorMsg}
              </div>
            ) : null}

            {successMsg ? (
              <div
                role="status"
                className="rounded-md border border-green-200 bg-green-50 px-3.5 py-2.5 text-sm text-green-800"
              >
                {successMsg}
              </div>
            ) : null}

            <div className="flex flex-wrap gap-3">
              {order.canAdvance && order.nextStage && order.nextStageLabel ? (
                <button
                  type="button"
                  disabled={pendingAction !== null}
                  onClick={() =>
                    runTransition({
                      action: "ADVANCE",
                      actorName,
                      targetStage: order.nextStage ?? undefined,
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-md bg-[var(--cobalt)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--cobalt-hover)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cobalt)]"
                >
                  {pendingAction === "ADVANCE" ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  )}
                  Move to {order.nextStageLabel}
                </button>
              ) : null}

              {order.canResume && order.heldFromLabel ? (
                <button
                  type="button"
                  disabled={pendingAction !== null}
                  onClick={() =>
                    runTransition({ action: "RESUME", actorName })
                  }
                  className="inline-flex items-center gap-2 rounded-md bg-[var(--cobalt)] px-4 py-2 text-sm font-medium text-white hover:bg-[var(--cobalt-hover)] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cobalt)]"
                >
                  {pendingAction === "RESUME" ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <PlayCircle className="h-4 w-4" aria-hidden="true" />
                  )}
                  Take off hold (return to {order.heldFromLabel})
                </button>
              ) : null}

              {order.canHold ? (
                <button
                  type="button"
                  disabled={pendingAction !== null}
                  onClick={() => {
                    setShowHoldForm((v) => !v);
                    setErrorMsg(null);
                  }}
                  className="inline-flex items-center gap-2 rounded-md border border-violet-300 bg-white px-4 py-2 text-sm font-medium text-violet-800 hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-600"
                >
                  <PauseCircle className="h-4 w-4" aria-hidden="true" />
                  {showHoldForm ? "Cancel hold" : "Put on hold"}
                </button>
              ) : null}
            </div>

            {showHoldForm && order.canHold ? (
              <div className="max-w-lg rounded-md border border-violet-200 bg-violet-50/60 p-4">
                <label
                  htmlFor="hold-reason"
                  className="block text-sm font-medium text-violet-950"
                >
                  Reason for hold (required)
                </label>
                <textarea
                  id="hold-reason"
                  rows={2}
                  maxLength={300}
                  value={holdReason}
                  onChange={(e) => setHoldReason(e.target.value)}
                  placeholder="e.g., Waiting for a clearer passport scan from the customer"
                  className="mt-1.5 w-full rounded-md border border-violet-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus-visible:border-violet-600 focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-violet-100"
                />
                <div className="mt-3 flex items-center justify-between gap-3">
                  <span className="text-xs text-violet-800">
                    {holdReason.trim().length}/300 characters
                  </span>
                  <button
                    type="button"
                    disabled={pendingAction !== null}
                    onClick={() =>
                      runTransition({
                        action: "HOLD",
                        actorName,
                        reason: holdReason,
                      })
                    }
                    className="inline-flex items-center gap-2 rounded-md bg-violet-700 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {pendingAction === "HOLD" ? (
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <PauseCircle className="h-4 w-4" aria-hidden="true" />
                    )}
                    Confirm hold
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </section>

      {/* Audit history */}
      <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <div className="flex items-center gap-2 border-b border-slate-200 px-5 py-3.5 sm:px-6">
          <History className="h-4 w-4 text-slate-500" aria-hidden="true" />
          <h2 className="text-base font-semibold text-slate-900">Order history</h2>
        </div>

        <ul className="divide-y divide-slate-100">
          {events.map((event) => (
            <li key={event.id} className="flex flex-col gap-1 px-5 py-3.5 text-sm sm:flex-row sm:items-start sm:justify-between sm:px-6">
              <div>
                <p className="font-medium text-slate-900">
                  {event.action === "SEEDED"
                    ? `Imported as ${formatStageLabel(event.toStage)}`
                    : event.action === "HOLD"
                      ? `Put on hold from ${formatStageLabel(event.fromStage)}`
                      : event.action === "RESUME"
                        ? `Taken off hold → returned to ${formatStageLabel(event.toStage)}`
                        : `Moved from ${formatStageLabel(event.fromStage)} to ${formatStageLabel(event.toStage)}`}
                </p>
                {event.reason ? (
                  <p className="mt-0.5 text-xs text-slate-600">{event.reason}</p>
                ) : null}
                <p className="mt-0.5 text-xs text-slate-500">By {event.actorName}</p>
              </div>
              <time className="shrink-0 font-mono text-xs tabular-nums text-slate-500">
                {formatEventTimestamp(event.createdAt)}
              </time>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
