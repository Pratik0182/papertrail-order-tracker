import { prisma } from "./prisma";
import { getAppToday } from "./config";
import { enrichOrders, normalizeReference, type ComputedOrder } from "./order-rules";
import { buildPriorityQueue, type PriorityQueueResult, type RankedOrder } from "./priority";

export const ORDER_SELECT = {
  id: true,
  reference: true,
  customerName: true,
  emailNormalized: true,
  emailOriginal: true,
  service: true,
  receivedOn: true,
  stage: true,
  stageSince: true,
  neededBy: true,
  heldFrom: true,
  holdReason: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const EVENT_SELECT = {
  id: true,
  action: true,
  fromStage: true,
  toStage: true,
  reason: true,
  actorName: true,
  createdAt: true,
} as const;

export interface OrdersDashboardData {
  appToday: string;
  orders: ComputedOrder[];
  priorityQueue: PriorityQueueResult;
  rankByReference: Record<string, RankedOrder>;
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

export async function getOrdersDashboardData(): Promise<OrdersDashboardData> {
  const appToday = getAppToday();
  const rows = await prisma.order.findMany({
    select: ORDER_SELECT,
    orderBy: [{ receivedOn: "asc" }, { reference: "asc" }],
  });

  const orders = enrichOrders(rows, appToday);
  const priorityQueue = buildPriorityQueue(orders, appToday);

  const rankByReference: Record<string, RankedOrder> = {};
  for (const ranked of priorityQueue.topOrders) {
    rankByReference[ranked.order.reference] = ranked;
  }

  let open = 0;
  let late = 0;
  let atRisk = 0;
  let onHold = 0;
  let onTrack = 0;
  let delivered = 0;
  let duplicateOrders = 0;
  let missingHoldReason = 0;

  for (const o of orders) {
    if (o.isDelivered) {
      delivered += 1;
    } else {
      open += 1;
    }
    if (o.isOnHold) onHold += 1;
    if (o.health === "LATE") late += 1;
    if (o.health === "AT_RISK") atRisk += 1;
    if (o.health === "ON_TRACK" && !o.isOnHold) onTrack += 1;
    if (o.duplicateGroupRefs.length > 0) duplicateOrders += 1;
    if (o.warnings.some((w) => w.code === "MISSING_HOLD_REASON")) {
      missingHoldReason += 1;
    }
  }

  return {
    appToday,
    orders,
    priorityQueue,
    rankByReference,
    counts: {
      total: orders.length,
      open,
      late,
      atRisk,
      lateOrAtRisk: late + atRisk,
      onHold,
      onTrack,
      delivered,
      duplicateOrders,
      missingHoldReason,
    },
  };
}

export async function getOrderDetailByReference(referenceInput: string) {
  const appToday = getAppToday();
  const reference = normalizeReference(referenceInput);

  const allOrders = await prisma.order.findMany({
    select: ORDER_SELECT,
    orderBy: { reference: "asc" },
  });

  const match = allOrders.find((o) => o.reference === reference);
  if (!match) {
    return null;
  }

  const events = await prisma.orderEvent.findMany({
    where: { orderId: match.id },
    select: EVENT_SELECT,
    orderBy: { createdAt: "desc" },
  });

  const enrichedAll = enrichOrders(allOrders, appToday);
  const order = enrichedAll.find((o) => o.reference === reference) ?? null;
  if (!order) {
    return null;
  }

  return {
    appToday,
    order,
    events: events.map((e) => ({
      ...e,
      createdAt: e.createdAt.toISOString(),
    })),
  };
}
