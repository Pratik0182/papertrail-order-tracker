import { describe, expect, it } from "vitest";
import { toCustomerOrderView } from "@/lib/customer-view";
import type { OrderRecord } from "@/lib/order-rules";

const heldOrder: OrderRecord = {
  id: "secret_internal_id",
  reference: "PT-1004",
  customerName: "Lucas Pereira",
  emailNormalized: "lucas.pereira@example.com",
  emailOriginal: "Lucas.Pereira@Example.com ",
  service: "POLICE_CERT",
  receivedOn: "2027-01-04",
  stage: "ON_HOLD",
  stageSince: "2027-01-06",
  neededBy: null,
  heldFrom: "DOCS_CHECKED",
  holdReason: "Internal note: Passport scan unreadable - suspect photo edit",
  createdAt: new Date("2027-01-04T00:00:00Z"),
  updatedAt: new Date("2027-01-06T00:00:00Z"),
};

describe("customer privacy allowlist", () => {
  it("strips internal hold reasons, raw emails, ids, and internal stage metadata", () => {
    const view = toCustomerOrderView(heldOrder);
    const serialized = JSON.stringify(view);

    expect(view.reference).toBe("PT-1004");
    expect(view.isOnHold).toBe(true);
    expect(view.statusLabel).toBe("Action needed");
    expect(view.stepIndex).toBe(1); // DOCS_CHECKED position
    expect(view.expectedDueDate).toBe("2027-01-18");

    expect(serialized).not.toContain("Passport scan unreadable");
    expect(serialized).not.toContain("suspect photo edit");
    expect(serialized).not.toContain("secret_internal_id");
    expect(serialized).not.toContain("holdReason");
    expect(serialized).not.toContain("heldFrom");
    expect(serialized).not.toContain("stageSince");
    expect(serialized).not.toContain("lucas.pereira@example.com");
    expect(serialized).not.toContain("emailOriginal");
  });
});
