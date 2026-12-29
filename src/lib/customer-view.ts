import {
  CUSTOMER_ON_HOLD_COPY,
  CUSTOMER_STAGE_COPY,
  LINEAR_STAGES,
  SERVICE_CONFIG,
  type LinearStage,
} from "./config";
import { computeSlaDueDate, isLinearStage, isServiceCode, type OrderRecord } from "./order-rules";

export interface CustomerOrderView {
  reference: string;
  serviceLabel: string;
  statusLabel: string;
  statusSummary: string;
  stepIndex: number;
  steps: Array<{ key: LinearStage; label: string }>;
  isOnHold: boolean;
  isDelivered: boolean;
  expectedDueDate: string;
  neededBy: string | null;
  lastUpdatedDate: string;
}

const CUSTOMER_STEPS: Array<{ key: LinearStage; label: string }> = [
  { key: "RECEIVED", label: "Received" },
  { key: "DOCS_CHECKED", label: "Documents checked" },
  { key: "SUBMITTED", label: "Submitted" },
  { key: "ISSUED", label: "Issued" },
  { key: "DELIVERED", label: "Delivered" },
];

/**
 * Explicit allowlist mapper for the public customer status endpoint.
 * Internal fields (holdReason, heldFrom, stageSince, email, staff actor names,
 * audit events, duplicate flags, data warnings, priority score) are never exposed.
 */
export function toCustomerOrderView(order: OrderRecord): CustomerOrderView {
  const serviceCode = isServiceCode(order.service) ? order.service : "POLICE_CERT";
  const serviceLabel = SERVICE_CONFIG[serviceCode].label;
  const expectedDueDate = computeSlaDueDate(order.receivedOn, serviceCode);
  const isOnHold = order.stage === "ON_HOLD";
  const isDelivered = order.stage === "DELIVERED";

  const activeLinearStage: LinearStage = isOnHold
    ? order.heldFrom && isLinearStage(order.heldFrom)
      ? order.heldFrom
      : "RECEIVED"
    : isLinearStage(order.stage)
      ? order.stage
      : "RECEIVED";

  const stepIndex = Math.max(0, LINEAR_STAGES.indexOf(activeLinearStage));
  const copy = isOnHold
    ? CUSTOMER_ON_HOLD_COPY
    : CUSTOMER_STAGE_COPY[activeLinearStage];

  return {
    reference: order.reference,
    serviceLabel,
    statusLabel: copy.label,
    statusSummary: copy.summary,
    stepIndex,
    steps: CUSTOMER_STEPS,
    isOnHold,
    isDelivered,
    expectedDueDate,
    neededBy: order.neededBy,
    lastUpdatedDate: order.stageSince,
  };
}
