import {
  AT_RISK_WORKING_DAYS,
  LINEAR_STAGES,
  SERVICE_CONFIG,
  STAGE_LABELS,
  type EventAction,
  type HealthStatus,
  type LinearStage,
  type OrderStage,
  type ServiceCode,
} from "./config";
import {
  addWorkingDays,
  isWeekendDate,
  workingDaysBetween,
} from "./working-days";

export interface OrderRecord {
  id: string;
  reference: string;
  customerName: string;
  emailNormalized: string;
  emailOriginal: string;
  service: string;
  receivedOn: string;
  stage: string;
  stageSince: string;
  neededBy: string | null;
  heldFrom: string | null;
  holdReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DataWarning {
  code:
    | "POSSIBLE_DUPLICATE"
    | "MISSING_HOLD_REASON"
    | "WEEKEND_RECEIVED"
    | "TIGHT_CUSTOMER_DEADLINE"
    | "EMAIL_NORMALIZED";
  label: string;
  severity: "warning" | "info";
}

export interface ComputedOrder extends OrderRecord {
  serviceCode: ServiceCode;
  serviceLabel: string;
  serviceShortLabel: string;
  stageCode: OrderStage;
  stageLabel: string;
  heldFromCode: LinearStage | null;
  heldFromLabel: string | null;
  nextStage: LinearStage | null;
  nextStageLabel: string | null;
  slaWorkingDays: number;
  slaDueDate: string;
  effectiveDueDate: string;
  workingDaysToDue: number;
  workingDaysInStage: number;
  health: HealthStatus;
  isOnHold: boolean;
  isDelivered: boolean;
  isLateOrAtRisk: boolean;
  canAdvance: boolean;
  canHold: boolean;
  canResume: boolean;
  duplicateGroupRefs: string[];
  warnings: DataWarning[];
}

export type TransitionCommand =
  | { action: "ADVANCE"; actorName: string; targetStage?: string }
  | { action: "HOLD"; actorName: string; reason?: string | null }
  | { action: "RESUME"; actorName: string };

export interface TransitionResult {
  action: EventAction;
  fromStage: OrderStage;
  toStage: OrderStage;
  heldFrom: LinearStage | null;
  holdReason: string | null;
  reason: string | null;
  actorName: string;
  stageSince: string;
}

export class OrderRuleError extends Error {
  public readonly statusCode: 400 | 409;
  public readonly code: string;

  constructor(code: string, message: string, statusCode: 400 | 409 = 409) {
    super(message);
    this.name = "OrderRuleError";
    this.code = code;
    this.statusCode = statusCode;
  }
}

export function isLinearStage(stage: string): stage is LinearStage {
  return (LINEAR_STAGES as readonly string[]).includes(stage);
}

export function isServiceCode(service: string): service is ServiceCode {
  return Object.prototype.hasOwnProperty.call(SERVICE_CONFIG, service);
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function normalizeReference(reference: string): string {
  return reference.trim().toUpperCase();
}

export function getNextStage(stage: string): LinearStage | null {
  if (!isLinearStage(stage)) {
    return null;
  }
  const idx = LINEAR_STAGES.indexOf(stage);
  if (idx < 0 || idx >= LINEAR_STAGES.length - 1) {
    return null;
  }
  return LINEAR_STAGES[idx + 1] ?? null;
}

export function computeSlaDueDate(receivedOn: string, service: ServiceCode): string {
  return addWorkingDays(receivedOn, SERVICE_CONFIG[service].slaWorkingDays);
}

export function computeHealth(
  stage: string,
  slaDueDate: string,
  today: string,
): HealthStatus {
  if (stage === "DELIVERED") {
    return "DELIVERED";
  }
  if (slaDueDate < today) {
    return "LATE";
  }
  const atRiskCutoff = addWorkingDays(today, AT_RISK_WORKING_DAYS);
  if (slaDueDate <= atRiskCutoff) {
    return "AT_RISK";
  }
  return "ON_TRACK";
}

export function buildDuplicateKey(order: Pick<OrderRecord, "emailNormalized" | "service" | "receivedOn">): string {
  return `${order.emailNormalized}|${order.service}|${order.receivedOn}`;
}

export function enrichOrders(orders: OrderRecord[], today: string): ComputedOrder[] {
  const duplicateMap = new Map<string, string[]>();
  for (const order of orders) {
    const key = buildDuplicateKey(order);
    const list = duplicateMap.get(key) ?? [];
    list.push(order.reference);
    duplicateMap.set(key, list);
  }

  return orders.map((order) => {
    const serviceCode: ServiceCode = isServiceCode(order.service)
      ? order.service
      : "POLICE_CERT";
    const serviceMeta = SERVICE_CONFIG[serviceCode];
    const stageCode: OrderStage =
      order.stage === "ON_HOLD" || isLinearStage(order.stage)
        ? order.stage
        : "RECEIVED";
    const heldFromCode: LinearStage | null =
      order.heldFrom && isLinearStage(order.heldFrom) ? order.heldFrom : null;

    const slaDueDate = computeSlaDueDate(order.receivedOn, serviceCode);
    const effectiveDueDate =
      order.neededBy && order.neededBy < slaDueDate ? order.neededBy : slaDueDate;
    const workingDaysToDue = workingDaysBetween(today, slaDueDate);
    const workingDaysInStage = Math.max(0, workingDaysBetween(order.stageSince, today));
    const health = computeHealth(stageCode, slaDueDate, today);

    const isOnHold = stageCode === "ON_HOLD";
    const isDelivered = stageCode === "DELIVERED";
    const nextStage = isOnHold ? null : getNextStage(stageCode);

    const dupKey = buildDuplicateKey(order);
    const dupGroup = (duplicateMap.get(dupKey) ?? []).filter(
      (ref) => ref !== order.reference,
    );

    const warnings: DataWarning[] = [];
    if (dupGroup.length > 0) {
      warnings.push({
        code: "POSSIBLE_DUPLICATE",
        label: `Possible duplicate of ${dupGroup.join(", ")}`,
        severity: "warning",
      });
    }
    if (isOnHold && (!order.holdReason || order.holdReason.trim().length === 0)) {
      warnings.push({
        code: "MISSING_HOLD_REASON",
        label: "Missing hold reason in source data",
        severity: "warning",
      });
    }
    if (order.neededBy && order.neededBy < slaDueDate && !isDelivered) {
      warnings.push({
        code: "TIGHT_CUSTOMER_DEADLINE",
        label: "Customer deadline earlier than SLA target",
        severity: "warning",
      });
    }
    if (isWeekendDate(order.receivedOn)) {
      warnings.push({
        code: "WEEKEND_RECEIVED",
        label: "Received on weekend (Day 1 starts next Monday)",
        severity: "info",
      });
    }
    if (order.emailOriginal !== order.emailNormalized) {
      warnings.push({
        code: "EMAIL_NORMALIZED",
        label: "Email normalized from untidy source value",
        severity: "info",
      });
    }

    return {
      ...order,
      serviceCode,
      serviceLabel: serviceMeta.label,
      serviceShortLabel: serviceMeta.shortLabel,
      stageCode,
      stageLabel: STAGE_LABELS[stageCode],
      heldFromCode,
      heldFromLabel: heldFromCode ? STAGE_LABELS[heldFromCode] : null,
      nextStage,
      nextStageLabel: nextStage ? STAGE_LABELS[nextStage] : null,
      slaWorkingDays: serviceMeta.slaWorkingDays,
      slaDueDate,
      effectiveDueDate,
      workingDaysToDue,
      workingDaysInStage,
      health,
      isOnHold,
      isDelivered,
      isLateOrAtRisk: health === "LATE" || health === "AT_RISK",
      canAdvance: nextStage !== null,
      canHold: !isOnHold && !isDelivered,
      canResume: isOnHold && heldFromCode !== null && heldFromCode !== "DELIVERED",
      duplicateGroupRefs: dupGroup,
      warnings,
    };
  });
}

/**
 * Pure server-side rule validator for every state transition.
 * Throws OrderRuleError (400 or 409) when any rule is violated.
 */
export function applyOrderTransition(
  order: Pick<OrderRecord, "stage" | "heldFrom" | "holdReason">,
  command: TransitionCommand,
  today: string,
): TransitionResult {
  const actorName = command.actorName.trim();
  if (!actorName) {
    throw new OrderRuleError(
      "ACTOR_REQUIRED",
      "A staff name is required to record who made this change.",
      400,
    );
  }

  const currentStage = order.stage;
  if (currentStage !== "ON_HOLD" && !isLinearStage(currentStage)) {
    throw new OrderRuleError(
      "INVALID_CURRENT_STAGE",
      `Order has unrecognized stage "${currentStage}".`,
      409,
    );
  }

  if (command.action === "ADVANCE") {
    if (currentStage === "DELIVERED") {
      throw new OrderRuleError(
        "ALREADY_DELIVERED",
        "Delivered orders are complete and cannot move further.",
        409,
      );
    }
    if (currentStage === "ON_HOLD") {
      throw new OrderRuleError(
        "ORDER_ON_HOLD",
        "Take this order off hold before advancing it to the next stage.",
        409,
      );
    }

    const nextStage = getNextStage(currentStage);
    if (!nextStage) {
      throw new OrderRuleError(
        "NO_NEXT_STAGE",
        `Cannot advance beyond ${STAGE_LABELS[currentStage]}.`,
        409,
      );
    }

    if (command.targetStage && command.targetStage !== nextStage) {
      throw new OrderRuleError(
        "ILLEGAL_STAGE_JUMP",
        `Orders must move one stage at a time. From "${STAGE_LABELS[currentStage]}" the only valid next stage is "${STAGE_LABELS[nextStage]}".`,
        409,
      );
    }

    return {
      action: "ADVANCE",
      fromStage: currentStage,
      toStage: nextStage,
      heldFrom: null,
      holdReason: null,
      reason: null,
      actorName,
      stageSince: today,
    };
  }

  if (command.action === "HOLD") {
    if (currentStage === "DELIVERED") {
      throw new OrderRuleError(
        "CANNOT_HOLD_DELIVERED",
        "Delivered orders cannot be put on hold.",
        409,
      );
    }
    if (currentStage === "ON_HOLD") {
      throw new OrderRuleError(
        "ALREADY_ON_HOLD",
        "This order is already on hold.",
        409,
      );
    }

    const trimmedReason = command.reason?.trim() ?? "";
    if (!trimmedReason) {
      throw new OrderRuleError(
        "HOLD_REASON_REQUIRED",
        "A reason is required when putting an order on hold.",
        400,
      );
    }
    if (trimmedReason.length > 300) {
      throw new OrderRuleError(
        "HOLD_REASON_TOO_LONG",
        "Hold reason must be 300 characters or fewer.",
        400,
      );
    }

    return {
      action: "HOLD",
      fromStage: currentStage,
      toStage: "ON_HOLD",
      heldFrom: currentStage,
      holdReason: trimmedReason,
      reason: trimmedReason,
      actorName,
      stageSince: today,
    };
  }

  if (command.action === "RESUME") {
    if (currentStage !== "ON_HOLD") {
      throw new OrderRuleError(
        "NOT_ON_HOLD",
        "Only orders that are currently on hold can be taken off hold.",
        409,
      );
    }
    if (!order.heldFrom || !isLinearStage(order.heldFrom) || order.heldFrom === "DELIVERED") {
      throw new OrderRuleError(
        "MISSING_HELD_FROM",
        "Cannot resume because the previous stage before hold is missing or invalid.",
        409,
      );
    }

    return {
      action: "RESUME",
      fromStage: "ON_HOLD",
      toStage: order.heldFrom,
      heldFrom: null,
      holdReason: null,
      reason: order.holdReason ? `Resumed (was: ${order.holdReason})` : "Resumed from hold",
      actorName,
      stageSince: today,
    };
  }

  throw new OrderRuleError("UNKNOWN_ACTION", "Unsupported transition action.", 400);
}
