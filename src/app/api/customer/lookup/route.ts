import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { toCustomerOrderView } from "@/lib/customer-view";
import { normalizeEmail, normalizeReference } from "@/lib/order-rules";
import { ORDER_SELECT } from "@/lib/queries";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { customerLookupSchema } from "@/lib/validation";

const LOOKUP_LIMIT_MAX = 20;
const LOOKUP_WINDOW_MS = 60_000;

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`customer-lookup:${ip}`, LOOKUP_LIMIT_MAX, LOOKUP_WINDOW_MS);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many lookup attempts. Please wait a minute and try again." },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Request body must be valid JSON." },
        { status: 400 },
      );
    }

    const parsed = customerLookupSchema.safeParse(body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message ?? "Enter a valid reference and email.";
      return NextResponse.json(
        { error: firstIssue, details: parsed.error.flatten().fieldErrors },
        { status: 400 },
      );
    }

    const reference = normalizeReference(parsed.data.reference);
    const emailNormalized = normalizeEmail(parsed.data.email);

    const order = await prisma.order.findFirst({
      where: {
        reference,
        emailNormalized,
      },
      select: ORDER_SELECT,
    });

    // Generic error avoids revealing whether a reference exists for another email
    if (!order) {
      return NextResponse.json(
        {
          error:
            "We couldn't find an order matching that reference and email. Check both values and try again.",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      order: toCustomerOrderView(order),
    });
  } catch (error) {
    console.error("[POST /api/customer/lookup] Failed:", error);
    return NextResponse.json(
      { error: "Unable to check order status right now. Please try again shortly." },
      { status: 500 },
    );
  }
}
