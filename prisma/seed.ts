import fs from "node:fs";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

interface RawOrder {
  reference: string;
  customerName: string;
  email: string;
  service: string;
  receivedOn: string;
  stage: string;
  stageSince: string;
  neededBy: string | null;
  heldFrom: string | null;
  holdReason: string | null;
}

function loadRawOrders(): RawOrder[] {
  const filePath = path.join(process.cwd(), "data", "orders.json");
  const raw = fs.readFileSync(filePath, "utf-8");
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error("data/orders.json must contain a JSON array of orders");
  }
  return parsed as RawOrder[];
}

async function main() {
  const rows = loadRawOrders();
  let createdEvents = 0;

  for (const row of rows) {
    const emailOriginal = row.email;
    const emailNormalized = row.email.trim().toLowerCase();
    const reference = row.reference.trim().toUpperCase();

    const order = await prisma.order.upsert({
      where: { reference },
      update: {},
      create: {
        reference,
        customerName: row.customerName.trim(),
        emailNormalized,
        emailOriginal,
        service: row.service,
        receivedOn: row.receivedOn,
        stage: row.stage,
        stageSince: row.stageSince,
        neededBy: row.neededBy,
        heldFrom: row.heldFrom,
        holdReason: row.holdReason,
      },
    });

    const existingEventCount = await prisma.orderEvent.count({
      where: { orderId: order.id },
    });

    if (existingEventCount === 0) {
      await prisma.orderEvent.create({
        data: {
          orderId: order.id,
          action: "SEEDED",
          fromStage: null,
          toStage: row.stage,
          reason: row.holdReason,
          actorName: "Initial import",
        },
      });
      createdEvents += 1;
    }
  }

  console.log(
    `Seed complete: ${rows.length} orders ensured (${createdEvents} initial history events created).`,
  );
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
