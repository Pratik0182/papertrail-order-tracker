import { describe, expect, it } from "vitest";
import {
  applyOrderTransition,
  computeHealth,
  enrichOrders,
  normalizeEmail,
  OrderRuleError,
  type OrderRecord,
} from "@/lib/order-rules";

const TODAY = "2027-01-11";

function makeOrder(overrides: Partial<OrderRecord> = {}): OrderRecord {
  return {
    id: "ord_1",
    reference: "PT-9001",
    customerName: "Test User",
    emailNormalized: "test@example.com",
    emailOriginal: "test@example.com",
    service: "FINGERPRINT",
    receivedOn: "2027-01-08",
    stage: "RECEIVED",
    stageSince: "2027-01-08",
    neededBy: null,
    heldFrom: null,
    holdReason: null,
    createdAt: new Date("2027-01-08T09:00:00Z"),
    updatedAt: new Date("2027-01-08T09:00:00Z"),
    ...overrides,
  };
}

describe("order transition rules", () => {
  it("advances linearly one stage at a time", () => {
    const step1 = applyOrderTransition(
      { stage: "RECEIVED", heldFrom: null, holdReason: null },
      { action: "ADVANCE", actorName: "Neha" },
      TODAY,
    );
    expect(step1.toStage).toBe("DOCS_CHECKED");
    expect(step1.stageSince).toBe(TODAY);
    expect(step1.actorName).toBe("Neha");

    const step2 = applyOrderTransition(
      { stage: "ISSUED", heldFrom: null, holdReason: null },
      { action: "ADVANCE", actorName: "Neha", targetStage: "DELIVERED" },
      TODAY,
    );
    expect(step2.toStage).toBe("DELIVERED");
  });

  it("rejects skipping a stage or moving backwards", () => {
    expect(() =>
      applyOrderTransition(
        { stage: "RECEIVED", heldFrom: null, holdReason: null },
        { action: "ADVANCE", actorName: "Neha", targetStage: "SUBMITTED" },
        TODAY,
      ),
    ).toThrowError(OrderRuleError);

    expect(() =>
      applyOrderTransition(
        { stage: "SUBMITTED", heldFrom: null, holdReason: null },
        { action: "ADVANCE", actorName: "Neha", targetStage: "DOCS_CHECKED" },
        TODAY,
      ),
    ).toThrowError(/one stage at a time/i);
  });

  it("rejects advancing a delivered or on-hold order", () => {
    expect(() =>
      applyOrderTransition(
        { stage: "DELIVERED", heldFrom: null, holdReason: null },
        { action: "ADVANCE", actorName: "Neha" },
        TODAY,
      ),
    ).toThrowError(/Delivered orders/i);

    expect(() =>
      applyOrderTransition(
        { stage: "ON_HOLD", heldFrom: "SUBMITTED", holdReason: "ID check" },
        { action: "ADVANCE", actorName: "Neha" },
        TODAY,
      ),
    ).toThrowError(/off hold/i);
  });

  it("requires a non-empty reason to put an order on hold and forbids holding delivered orders", () => {
    expect(() =>
      applyOrderTransition(
        { stage: "DOCS_CHECKED", heldFrom: null, holdReason: null },
        { action: "HOLD", actorName: "Neha", reason: "   " },
        TODAY,
      ),
    ).toThrowError(/reason is required/i);

    expect(() =>
      applyOrderTransition(
        { stage: "DELIVERED", heldFrom: null, holdReason: null },
        { action: "HOLD", actorName: "Neha", reason: "Late correction" },
        TODAY,
      ),
    ).toThrowError(/Delivered orders cannot be put on hold/i);

    const held = applyOrderTransition(
      { stage: "SUBMITTED", heldFrom: null, holdReason: null },
      { action: "HOLD", actorName: "Neha", reason: " Waiting on signature " },
      TODAY,
    );
    expect(held.toStage).toBe("ON_HOLD");
    expect(held.heldFrom).toBe("SUBMITTED");
    expect(held.holdReason).toBe("Waiting on signature");
  });

  it("resumes strictly to heldFrom and rejects resume when not on hold or missing heldFrom", () => {
    const resumed = applyOrderTransition(
      { stage: "ON_HOLD", heldFrom: "DOCS_CHECKED", holdReason: "Blurred passport" },
      { action: "RESUME", actorName: "Rohan" },
      TODAY,
    );
    expect(resumed.toStage).toBe("DOCS_CHECKED");
    expect(resumed.heldFrom).toBeNull();
    expect(resumed.holdReason).toBeNull();

    expect(() =>
      applyOrderTransition(
        { stage: "RECEIVED", heldFrom: null, holdReason: null },
        { action: "RESUME", actorName: "Rohan" },
        TODAY,
      ),
    ).toThrowError(/currently on hold/i);

    expect(() =>
      applyOrderTransition(
        { stage: "ON_HOLD", heldFrom: null, holdReason: "Legacy row" },
        { action: "RESUME", actorName: "Rohan" },
        TODAY,
      ),
    ).toThrowError(/previous stage before hold is missing/i);
  });

  it("requires a non-blank staff actor name", () => {
    expect(() =>
      applyOrderTransition(
        { stage: "RECEIVED", heldFrom: null, holdReason: null },
        { action: "ADVANCE", actorName: "   " },
        TODAY,
      ),
    ).toThrowError(/staff name is required/i);
  });
});

describe("health classification and untidy data flags", () => {
  it("classifies Late, At risk (0..2 wd), On track, and Delivered accurately", () => {
    expect(computeHealth("SUBMITTED", "2027-01-08", TODAY)).toBe("LATE");
    expect(computeHealth("DOCS_CHECKED", "2027-01-11", TODAY)).toBe("AT_RISK");
    expect(computeHealth("RECEIVED", "2027-01-13", TODAY)).toBe("AT_RISK");
    expect(computeHealth("RECEIVED", "2027-01-14", TODAY)).toBe("ON_TRACK");
    expect(computeHealth("DELIVERED", "2027-01-01", TODAY)).toBe("DELIVERED");
  });

  it("normalizes email and surfaces duplicate, missing hold reason, and weekend warnings", () => {
    expect(normalizeEmail("  Mei.Tanaka@Example.com ")).toBe("mei.tanaka@example.com");

    const enriched = enrichOrders(
      [
        makeOrder({
          reference: "PT-1007",
          emailNormalized: "priya.nair@example.com",
          emailOriginal: "priya.nair@example.com",
        }),
        makeOrder({
          id: "ord_2",
          reference: "PT-1008",
          emailNormalized: "priya.nair@example.com",
          emailOriginal: "priya.nair@example.com",
        }),
        makeOrder({
          id: "ord_3",
          reference: "PT-1009",
          service: "POLICE_CERT",
          receivedOn: "2026-12-23",
          stage: "ON_HOLD",
          heldFrom: "DOCS_CHECKED",
          holdReason: null,
        }),
        makeOrder({
          id: "ord_4",
          reference: "PT-1006",
          service: "POLICE_CERT",
          receivedOn: "2027-01-02",
          stage: "SUBMITTED",
        }),
      ],
      TODAY,
    );

    const pt1007 = enriched.find((o) => o.reference === "PT-1007");
    const pt1009 = enriched.find((o) => o.reference === "PT-1009");
    const pt1006 = enriched.find((o) => o.reference === "PT-1006");

    expect(pt1007?.warnings.some((w) => w.code === "POSSIBLE_DUPLICATE")).toBe(true);
    expect(pt1009?.warnings.some((w) => w.code === "MISSING_HOLD_REASON")).toBe(true);
    expect(pt1009?.health).toBe("LATE");
    expect(pt1006?.warnings.some((w) => w.code === "WEEKEND_RECEIVED")).toBe(true);
  });
});
