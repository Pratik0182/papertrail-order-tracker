import { NextRequest, NextResponse } from "next/server";
import { getOrdersDashboardData } from "@/lib/queries";
import { ordersQuerySchema } from "@/lib/validation";

export async function GET(request: NextRequest) {
  try {
    const params = request.nextUrl.searchParams;
    const parsed = ordersQuerySchema.safeParse({
      stage: params.get("stage") || undefined,
      health: params.get("health") || undefined,
      view: params.get("view") || undefined,
      q: params.get("q") || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid query parameters.",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 },
      );
    }

    const { stage, health, view, q } = parsed.data;
    const data = await getOrdersDashboardData();

    let list =
      view === "top10"
        ? data.priorityQueue.topOrders.map((r) => r.order)
        : [...data.orders];

    if (stage) {
      list = list.filter((o) => o.stageCode === stage);
    }

    if (health === "LATE") {
      list = list.filter((o) => o.health === "LATE");
    } else if (health === "AT_RISK") {
      list = list.filter((o) => o.health === "AT_RISK");
    } else if (health === "LATE_OR_AT_RISK") {
      list = list.filter((o) => o.isLateOrAtRisk);
    } else if (health === "ON_TRACK") {
      list = list.filter((o) => o.health === "ON_TRACK" && !o.isOnHold);
    } else if (health === "ON_HOLD") {
      list = list.filter((o) => o.isOnHold);
    } else if (health === "DELIVERED") {
      list = list.filter((o) => o.isDelivered);
    }

    if (q) {
      const needle = q.toLowerCase();
      list = list.filter(
        (o) =>
          o.reference.toLowerCase().includes(needle) ||
          o.customerName.toLowerCase().includes(needle) ||
          o.emailNormalized.includes(needle) ||
          o.serviceLabel.toLowerCase().includes(needle),
      );
    }

    const serialized = list.map((o) => ({
      ...o,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
      priority: data.rankByReference[o.reference]
        ? {
            rank: data.rankByReference[o.reference]!.rank,
            score: data.rankByReference[o.reference]!.score,
            reasons: data.rankByReference[o.reference]!.reasons,
          }
        : null,
    }));

    return NextResponse.json({
      appToday: data.appToday,
      counts: data.counts,
      orders: serialized,
    });
  } catch (error) {
    console.error("[GET /api/orders] Failed:", error);
    return NextResponse.json(
      { error: "Unable to load orders right now." },
      { status: 500 },
    );
  }
}
