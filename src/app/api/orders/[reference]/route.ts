import { NextResponse } from "next/server";
import { getOrderDetailByReference } from "@/lib/queries";
import { referenceParamSchema } from "@/lib/validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ reference: string }> },
) {
  try {
    const { reference } = await context.params;
    const parsedRef = referenceParamSchema.safeParse(reference);
    if (!parsedRef.success) {
      return NextResponse.json(
        { error: "Invalid order reference format." },
        { status: 400 },
      );
    }

    const detail = await getOrderDetailByReference(parsedRef.data);
    if (!detail) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    return NextResponse.json({
      appToday: detail.appToday,
      order: {
        ...detail.order,
        createdAt: detail.order.createdAt.toISOString(),
        updatedAt: detail.order.updatedAt.toISOString(),
      },
      events: detail.events,
    });
  } catch (error) {
    console.error("[GET /api/orders/[reference]] Failed:", error);
    return NextResponse.json(
      { error: "Unable to load order details." },
      { status: 500 },
    );
  }
}
