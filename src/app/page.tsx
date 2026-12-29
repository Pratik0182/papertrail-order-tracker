import { AppHeader } from "@/components/AppHeader";
import { OpsConsole, type ClientOrderRow } from "@/components/OpsConsole";
import { getOrdersDashboardData } from "@/lib/queries";

export const dynamic = "force-dynamic";

function toClientRow(
  order: Awaited<ReturnType<typeof getOrdersDashboardData>>["orders"][number],
  priority: ClientOrderRow["priority"],
): ClientOrderRow {
  return {
    reference: order.reference,
    customerName: order.customerName,
    emailNormalized: order.emailNormalized,
    serviceLabel: order.serviceLabel,
    serviceShortLabel: order.serviceShortLabel,
    receivedOn: order.receivedOn,
    stageCode: order.stageCode,
    stageLabel: order.stageLabel,
    stageSince: order.stageSince,
    neededBy: order.neededBy,
    heldFromLabel: order.heldFromLabel,
    holdReason: order.holdReason,
    slaWorkingDays: order.slaWorkingDays,
    slaDueDate: order.slaDueDate,
    workingDaysToDue: order.workingDaysToDue,
    workingDaysInStage: order.workingDaysInStage,
    health: order.health,
    isOnHold: order.isOnHold,
    isDelivered: order.isDelivered,
    isLateOrAtRisk: order.isLateOrAtRisk,
    warnings: order.warnings,
    priority,
  };
}

export default async function HomePage() {
  const data = await getOrdersDashboardData();

  const orders: ClientOrderRow[] = data.orders.map((order) => {
    const ranked = data.rankByReference[order.reference];
    return toClientRow(
      order,
      ranked
        ? { rank: ranked.rank, score: ranked.score, reasons: ranked.reasons }
        : null,
    );
  });

  const heldOrders: ClientOrderRow[] = data.priorityQueue.heldOrders.map((order) =>
    toClientRow(order, null),
  );

  return (
    <div className="min-h-screen bg-[var(--paper)]">
      <AppHeader appToday={data.appToday} active="ops" />
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">
        <OpsConsole
          orders={orders}
          heldOrders={heldOrders}
          counts={data.counts}
        />
      </main>
    </div>
  );
}
