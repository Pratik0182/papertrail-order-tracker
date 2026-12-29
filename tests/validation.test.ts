import { describe, expect, it } from "vitest";
import {
  customerLookupSchema,
  ordersQuerySchema,
  referenceParamSchema,
  transitionRequestSchema,
} from "@/lib/validation";

describe("request validation schemas", () => {
  it("accepts valid references and rejects injection-like strings", () => {
    expect(referenceParamSchema.safeParse("PT-1001").success).toBe(true);
    expect(referenceParamSchema.safeParse("../etc/passwd").success).toBe(false);
    expect(referenceParamSchema.safeParse("PT-1001; DROP TABLE").success).toBe(false);
  });

  it("validates query filters strictly", () => {
    expect(ordersQuerySchema.safeParse({ stage: "SUBMITTED", health: "LATE_OR_AT_RISK" }).success).toBe(true);
    expect(ordersQuerySchema.safeParse({ stage: "BOGUS" }).success).toBe(false);
    expect(ordersQuerySchema.safeParse({ view: "top10" }).success).toBe(true);
  });

  it("validates transition payloads and rejects blank actor or oversized hold reason", () => {
    expect(
      transitionRequestSchema.safeParse({ action: "ADVANCE", actorName: "Asha" }).success,
    ).toBe(true);
    expect(
      transitionRequestSchema.safeParse({ action: "ADVANCE", actorName: "   " }).success,
    ).toBe(false);
    expect(
      transitionRequestSchema.safeParse({
        action: "HOLD",
        actorName: "Asha",
        reason: "x".repeat(301),
      }).success,
    ).toBe(false);
  });

  it("trims untidy customer emails before validation", () => {
    const parsed = customerLookupSchema.safeParse({
      reference: " pt-1003 ",
      email: "Mei.Tanaka@Example.com ",
    });
    expect(parsed.success).toBe(true);
  });
});
