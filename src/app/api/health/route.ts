import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAppToday } from "@/lib/config";

export async function GET() {
  try {
    const orderCount = await prisma.order.count();
    return NextResponse.json({
      ok: true,
      db: "connected",
      appToday: getAppToday(),
      orderCount,
    });
  } catch (error) {
    console.error("[GET /api/health] Database check failed:", error);
    return NextResponse.json(
      { ok: false, db: "error", error: "Database connectivity check failed." },
      { status: 500 },
    );
  }
}
