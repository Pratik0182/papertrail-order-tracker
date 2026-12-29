import { TOP_QUEUE_LIMIT } from "./config";
import type { ComputedOrder } from "./order-rules";
import { formatShortDate, workingDaysBetween } from "./working-days";

export interface RankedOrder {
  order: ComputedOrder;
  rank: number;
  score: number;
  reasons: string[];
}

export interface PriorityQueueResult {
  topOrders: RankedOrder[];
  totalActionable: number;
  heldOrders: ComputedOrder[];
  heldMissingReasonCount: number;
  deliveredCount: number;
}

/**
 * Part 2: "I start at 9 am with 40 open orders and time to work on 10. Which 10 should I pick?"
 *
 * Ranks actionable orders (open and not on hold) using a transparent, deterministic score:
 * 1. SLA urgency (overdue > due today > due within 2 working days > later)
 * 2. Customer `neededBy` urgency when earlier than the internal SLA date
 * 3. Stage-aging nudge when an order has sat in the same stage for >2 working days
 * 4. Tie-breakers: earliest effectiveDueDate, earliest stageSince, lowest reference
 *
 * On-hold orders are excluded from the actionable Top 10 because ops cannot advance them
 * until the blocker clears, but they are surfaced separately so missing reasons never vanish.
 */
export function scoreOrder(order: ComputedOrder, today: string): {
  score: number;
  reasons: string[];
} {
  let score = 0;
  const reasons: string[] = [];

  // 1. SLA deadline urgency
  const wdToSla = order.workingDaysToDue;
  if (wdToSla < 0) {
    const overdueDays = Math.abs(wdToSla);
    score += 60 + Math.min(overdueDays * 8, 32);
    reasons.push(
      `${overdueDays} working day${overdueDays === 1 ? "" : "s"} overdue`,
    );
  } else if (wdToSla === 0) {
    score += 50;
    reasons.push("SLA due today");
  } else if (wdToSla === 1) {
    score += 35;
    reasons.push("SLA due tomorrow");
  } else if (wdToSla === 2) {
    score += 25;
    reasons.push("SLA due in 2 working days");
  } else {
    score += Math.max(0, 15 - wdToSla);
  }

  // 2. Customer deadline (`neededBy`) when tighter than SLA target
  if (order.neededBy && order.neededBy < order.slaDueDate) {
    const wdToNeeded = workingDaysBetween(today, order.neededBy);
    if (wdToNeeded < 0) {
      score += 40;
      reasons.push(`Customer deadline passed (${formatShortDate(order.neededBy)})`);
    } else if (wdToNeeded <= 2) {
      score += 30;
      reasons.push(`Customer needs by ${formatShortDate(order.neededBy)}`);
    } else {
      score += 20;
      reasons.push(
        `Needed by ${formatShortDate(order.neededBy)} (earlier than SLA)`,
      );
    }
  }

  // 3. Stage-aging nudge for stalled orders
  if (order.workingDaysInStage > 2) {
    const staleBonus = Math.min((order.workingDaysInStage - 2) * 2, 12);
    score += staleBonus;
    reasons.push(`${order.workingDaysInStage} wd in ${order.stageLabel}`);
  }

  if (order.duplicateGroupRefs.length > 0) {
    reasons.push(`Verify duplicate (${order.duplicateGroupRefs.join(", ")})`);
  }

  if (reasons.length === 0) {
    reasons.push(`Due ${formatShortDate(order.slaDueDate)}`);
  }

  return { score, reasons };
}

export function buildPriorityQueue(
  orders: ComputedOrder[],
  today: string,
  limit: number = TOP_QUEUE_LIMIT,
): PriorityQueueResult {
  const heldOrders: ComputedOrder[] = [];
  let deliveredCount = 0;
  const actionable: Array<{ order: ComputedOrder; score: number; reasons: string[] }> = [];

  for (const order of orders) {
    if (order.isDelivered) {
      deliveredCount += 1;
      continue;
    }
    if (order.isOnHold) {
      heldOrders.push(order);
      continue;
    }
    const { score, reasons } = scoreOrder(order, today);
    actionable.push({ order, score, reasons });
  }

  actionable.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.order.effectiveDueDate !== b.order.effectiveDueDate) {
      return a.order.effectiveDueDate.localeCompare(b.order.effectiveDueDate);
    }
    if (a.order.stageSince !== b.order.stageSince) {
      return a.order.stageSince.localeCompare(b.order.stageSince);
    }
    return a.order.reference.localeCompare(b.order.reference);
  });

  const topOrders: RankedOrder[] = actionable.slice(0, limit).map((item, idx) => ({
    order: item.order,
    rank: idx + 1,
    score: item.score,
    reasons: item.reasons,
  }));

  heldOrders.sort((a, b) => a.slaDueDate.localeCompare(b.slaDueDate));

  const heldMissingReasonCount = heldOrders.filter(
    (o) => !o.holdReason || o.holdReason.trim().length === 0,
  ).length;

  return {
    topOrders,
    totalActionable: actionable.length,
    heldOrders,
    heldMissingReasonCount,
    deliveredCount,
  };
}
