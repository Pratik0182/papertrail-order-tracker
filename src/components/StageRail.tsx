import { Check, Pause } from "lucide-react";
import type { LinearStage } from "@/lib/config";

interface StageRailProps {
  steps: Array<{ key: LinearStage; label: string }>;
  stepIndex: number;
  isOnHold: boolean;
  isDelivered: boolean;
}

export function StageRail({ steps, stepIndex, isOnHold, isDelivered }: StageRailProps) {
  return (
    <ol
      aria-label="Order progress"
      className="grid grid-cols-1 gap-3 sm:grid-cols-5 sm:gap-2"
    >
      {steps.map((step, idx) => {
        const isCompleted = isDelivered ? true : idx < stepIndex;
        const isCurrent = !isDelivered && idx === stepIndex;

        const circleClass = isCompleted
          ? "border-[var(--cobalt)] bg-[var(--cobalt)] text-white"
          : isCurrent && isOnHold
            ? "border-violet-600 bg-violet-50 text-violet-700 ring-4 ring-violet-100"
            : isCurrent
              ? "border-[var(--cobalt)] bg-white text-[var(--cobalt)] ring-4 ring-blue-50"
              : "border-slate-300 bg-white text-slate-400";

        const labelClass = isCompleted
          ? "text-slate-900 font-medium"
          : isCurrent && isOnHold
            ? "text-violet-800 font-semibold"
            : isCurrent
              ? "text-[var(--cobalt)] font-semibold"
              : "text-slate-500";

        return (
          <li key={step.key} className="relative flex items-center gap-3 sm:flex-col sm:items-start sm:gap-2">
            <div className="flex w-full items-center gap-2 sm:w-full">
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-xs font-semibold ${circleClass}`}
                aria-current={isCurrent ? "step" : undefined}
              >
                {isCompleted ? (
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                ) : isCurrent && isOnHold ? (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  idx + 1
                )}
              </span>
              {idx < steps.length - 1 ? (
                <div
                  className={`hidden h-0.5 flex-1 sm:block ${
                    idx < stepIndex || isDelivered ? "bg-[var(--cobalt)]" : "bg-slate-200"
                  }`}
                  aria-hidden="true"
                />
              ) : null}
            </div>
            <div className="sm:pr-2">
              <p className={`text-sm leading-tight ${labelClass}`}>{step.label}</p>
              {isCurrent && isOnHold ? (
                <p className="mt-0.5 text-xs text-violet-700">Paused here</p>
              ) : isCurrent ? (
                <p className="mt-0.5 text-xs text-slate-500">Current stage</p>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
