import { describe, expect, it } from "vitest";
import ordersJson from "../data/orders.json";
import { enrichOrders, type OrderRecord } from "@/lib/order-rules";
import { buildPriorityQueue } from "@/lib/priority";

const TODAY = "2027-01-11";

function loadSampleOrders(): OrderRecord[] {
  return ordersJson.map((row, idx) => ({
    id: `seed_${idx + 1}`,
    reference: row.reference,
    customerName: row.customerName,
    emailNormalized: row.email.trim().toLowerCase(),
    emailOriginal: row.email,
    service: row.service,
    receivedOn: row.receivedOn,
    stage: row.stage,
    stageSince: row.stageSince,
    neededBy: row.neededBy,
    heldFrom: row.heldFrom,
    holdReason: row.holdReason,
    createdAt: new Date("2027-01-01T00:00:00Z"),
    updatedAt: new Date("2027-01-01T00:00:00Z"),
  }));
}

describe("Part 2 priority queue", () => {
  it("excludes delivered and on-hold orders from the actionable Top 10 and surfaces missing-reason holds", () => {
    const computed = enrichOrders(loadSampleOrders(), TODAY);
    const queue = buildPriorityQueue(computed, TODAY, 10);

    const topRefs = queue.topOrders.map((r) => r.order.reference);
    expect(topRefs).not.toContain("PT-1005"); // DELIVERED
    expect(topRefs).not.toContain("PT-1004"); // ON_HOLD
    expect(topRefs).not.toContain("PT-1009"); // ON_HOLD

    expect(queue.deliveredCount).toBe(1);
    expect(queue.heldOrders.map((o) => o.reference)).toEqual(["PT-1009", "PT-1004"]);
    expect(queue.heldMissingReasonCount).toBe(1);
    expect(queue.topOrders.length).toBe(9); // 12 total - 1 delivered - 2 on hold
  });

  it("ranks overdue orders at the top and provides explainable reasons", () => {
    const computed = enrichOrders(loadSampleOrders(), TODAY);
    const queue = buildPriorityQueue(computed, TODAY, 10);

    // PT-1001 is 2 working days overdue and stalled 8 working days in SUBMITTED
    expect(queue.topOrders[0]?.order.reference).toBe("PT-1001");
    expect(queue.topOrders[0]?.reasons.some((r) => r.includes("overdue"))).toBe(true);

    // Late orders (PT-1001, PT-1010, PT-1012) and due-today tight neededBy (PT-1002) appear ahead of on-track PT-1006
    const refs = queue.topOrders.map((r) => r.order.reference);
    expect(refs.indexOf("PT-1010")).toBeLessThan(refs.indexOf("PT-1006"));
    expect(refs.indexOf("PT-1012")).toBeLessThan(refs.indexOf("PT-1006"));
    expect(refs.indexOf("PT-1002")).toBeLessThan(refs.indexOf("PT-1006"));
  });

  it("respects the Top 10 cap even when there are 40+ open orders", () => {
    const many = Array.from({ length: 40 }, (_, i) => ({
      id: `bulk_${i}`,
      reference: `PT-${2000 + i}`,
      customerName: `Customer ${i}`,
      emailNormalized: `c${i}@example.com`,
      emailOriginal: `c${i}@example.com`,
      service: i % 3 === 0 ? "FINGERPRINT" : i % 3 === 1 ? "APOSTILLE" : "POLICE_CERT",
      receivedOn: "2027-01-05",
      stage: "RECEIVED",
      stageSince: "2027-01-05",
      neededBy: null,
      heldFrom: null,
      holdReason: null,
      createdAt: new Date("2027-01-05T00:00:00Z"),
      updatedAt: new Date("2027-01-05T00:00:00Z"),
    }));

    const queue = buildPriorityQueue(enrichOrders(many, TODAY), TODAY, 10);
    expect(queue.totalActionable).toBe(40);
    expect(queue.topOrders).toHaveLength(10);
    expect(queue.topOrders[0]?.rank).toBe(1);
    expect(queue.topOrders[9]?.rank).toBe(10);
  });
});
