import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAppToday } from "@/lib/config";
import {
  applyOrderTransition,
  normalizeReference,
  OrderRuleError,
} from "@/lib/order-rules";
import { getOrderDetailByReference } from "@/lib/queries";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { referenceParamSchema, transitionRequestSchema } from "@/lib/validation";

const MUTATION_LIMIT_MAX = 60;
const MUTATION_WINDOW_MS = 60_000;

export async function POST(
  request: Request,
  context: { params: Promise<{ reference: string }> },
) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`transition:${ip}`, MUTATION_LIMIT_MAX, MUTATION_WINDOW_MS);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many update requests. Please wait a moment and try again." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  try {
    const { reference } = await context.params;
    const parsedRef = referenceParamSchema.safeParse(reference);
    if (!parsedRef.success) {
      return NextResponse.json(
        { error: "Invalid order reference format." },
        { status: 400 },
      );
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Request body must be valid JSON." },
        { status: 400 },
      );
    }

    const parsedBody = transitionRequestSchema.safeParse(body);
    if (!parsedBody.success) {
      const firstIssue = parsedBody.error.issues[0]?.message ?? "Invalid transition request.";
      return NextResponse.json(
        { error: firstIssue, details: parsedBody.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    const normalizedRef = normalizeReference(parsedRef.data);
    const today = getAppToday();

    await prisma.$transaction(async (tx) => {
      const existing = await tx.order.findUnique({
        where: { reference: normalizedRef },
        select: { id: true, stage: true, heldFrom: true, holdReason: true },
      });

      if (!existing) {
        throw new OrderRuleError("NOT_FOUND", "Order not found.", 409);
      }

      const result = applyOrderTransition(existing, parsedBody.data, today);

      await tx.order.update({
        where: { id: existing.id },
        data: {
          stage: result.toStage,
          stageSince: result.stageSince,
          heldFrom: result.heldFrom,
          holdReason: result.holdReason,
        },
      });

      await tx.orderEvent.create({
        data: {
          orderId: existing.id,
          action: result.action,
          fromStage: result.fromStage,
          toStage: result.toStage,
          reason: result.reason,
          actorName: result.actorName,
        },
      });
    });

    const updated = await getOrderDetailByReference(normalizedRef);
    if (!updated) {
      return NextResponse.json({ error: "Order not found." }, { status: 404 });
    }

    return NextResponse.json({
      appToday: updated.appToday,
      order: {
        ...updated.order,
        createdAt: updated.order.createdAt.toISOString(),
        updatedAt: updated.order.updatedAt.toISOString(),
      },
      events: updated.events,
    });
  } catch (error) {
    if (error instanceof OrderRuleError) {
      if (error.code === "NOT_FOUND") {
        return NextResponse.json({ error: error.message, code: error.code }, { status: 404 });
      }
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode },
      );
    }
    console.error("[POST /api/orders/[reference]/transition] Failed:", error);
    return NextResponse.json(
      { error: "Unable to update order status right now." },
      { status: 500 },
    );
  }
}
