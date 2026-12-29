import {
  AlertCircle,
  CheckCircle2,
  Clock,
  PauseCircle,
  ShieldCheck,
} from "lucide-react";
import type { HealthStatus, OrderStage } from "@/lib/config";
import { HEALTH_LABELS, STAGE_LABELS } from "@/lib/config";

export function HealthBadge({
  health,
  isOnHold,
}: {
  health: HealthStatus;
  isOnHold?: boolean;
}) {
  if (health === "LATE") {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-700">
        <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
        {HEALTH_LABELS.LATE}
      </span>
    );
  }
  if (health === "AT_RISK") {
    return (
      <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
        {HEALTH_LABELS.AT_RISK}
      </span>
    );
  }
  if (health === "DELIVERED") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-green-200 bg-green-50 px-2.5 py-0.5 text-xs font-semibold text-green-800">
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
        {HEALTH_LABELS.DELIVERED}
      </span>
    );
  }
  if (isOnHold) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 text-xs font-semibold text-violet-800">
        <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
        Paused
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800">
      <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
      {HEALTH_LABELS.ON_TRACK}
    </span>
  );
}

export function StagePill({ stage }: { stage: OrderStage }) {
  if (stage === "ON_HOLD") {
    return (
      <span className="inline-flex items-center gap-1 rounded border border-violet-200 bg-violet-50 px-2 py-0.5 text-xs font-medium text-violet-800">
        <PauseCircle className="h-3.5 w-3.5" aria-hidden="true" />
        {STAGE_LABELS.ON_HOLD}
      </span>
    );
  }
  if (stage === "DELIVERED") {
    return (
      <span className="inline-flex items-center rounded border border-green-200 bg-green-50 px-2 py-0.5 text-xs font-medium text-green-800">
        {STAGE_LABELS.DELIVERED}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center whitespace-nowrap rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-medium text-slate-800">
      {STAGE_LABELS[stage]}
    </span>
  );
}
