import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { OrderDetailClient } from "@/components/OrderDetailClient";
import { getOrderDetailByReference } from "@/lib/queries";
import { referenceParamSchema } from "@/lib/validation";

export const dynamic = "force-dynamic";

export default async function OrderDetailPage({
  params,
}: {
  params: Promise<{ reference: string }>;
}) {
  const { reference } = await params;
  const parsed = referenceParamSchema.safeParse(reference);
  if (!parsed.success) {
    notFound();
  }

  const detail = await getOrderDetailByReference(parsed.data);
  if (!detail) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-[var(--paper)]">
      <AppHeader appToday={detail.appToday} active="ops" />
      <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
        <OrderDetailClient
          initialOrder={{
            reference: detail.order.reference,
            customerName: detail.order.customerName,
            emailNormalized: detail.order.emailNormalized,
            emailOriginal: detail.order.emailOriginal,
            serviceLabel: detail.order.serviceLabel,
            receivedOn: detail.order.receivedOn,
            stageCode: detail.order.stageCode,
            stageLabel: detail.order.stageLabel,
            stageSince: detail.order.stageSince,
            neededBy: detail.order.neededBy,
            heldFromCode: detail.order.heldFromCode,
            heldFromLabel: detail.order.heldFromLabel,
            holdReason: detail.order.holdReason,
            nextStage: detail.order.nextStage,
            nextStageLabel: detail.order.nextStageLabel,
            slaWorkingDays: detail.order.slaWorkingDays,
            slaDueDate: detail.order.slaDueDate,
            workingDaysToDue: detail.order.workingDaysToDue,
            workingDaysInStage: detail.order.workingDaysInStage,
            health: detail.order.health,
            isOnHold: detail.order.isOnHold,
            isDelivered: detail.order.isDelivered,
            canAdvance: detail.order.canAdvance,
            canHold: detail.order.canHold,
            canResume: detail.order.canResume,
            warnings: detail.order.warnings,
          }}
          initialEvents={detail.events}
        />
      </main>
    </div>
  );
}
