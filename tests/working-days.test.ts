import { describe, expect, it } from "vitest";
import {
  addWorkingDays,
  isWeekendDate,
  parseIsoDate,
  workingDaysBetween,
} from "@/lib/working-days";
import { computeSlaDueDate } from "@/lib/order-rules";

describe("working-days calendar", () => {
  it("counts Day 1 as the first working day after receivedOn", () => {
    // Thursday 2027-01-07 -> +3 working days: Fri Jan 8 (1), Mon Jan 11 (2), Tue Jan 12 (3)
    expect(addWorkingDays("2027-01-07", 3)).toBe("2027-01-12");
  });

  it("handles Saturday receivedOn (PT-1006) by starting Day 1 on Monday", () => {
    expect(isWeekendDate("2027-01-02")).toBe(true);
    // Sat 2027-01-02 -> Day 1 is Mon 2027-01-04 -> Day 10 is Fri 2027-01-15
    expect(computeSlaDueDate("2027-01-02", "POLICE_CERT")).toBe("2027-01-15");
  });

  it("computes exact due dates across year boundary for all three services", () => {
    // PT-1001: POLICE_CERT (10 wd) received Thu 2026-12-24 -> Thu 2027-01-07
    expect(computeSlaDueDate("2026-12-24", "POLICE_CERT")).toBe("2027-01-07");
    // PT-1002: APOSTILLE (7 wd) received Thu 2026-12-31 -> Mon 2027-01-11
    expect(computeSlaDueDate("2026-12-31", "APOSTILLE")).toBe("2027-01-11");
    // PT-1007: FINGERPRINT (3 wd) received Fri 2027-01-08 -> Wed 2027-01-13
    expect(computeSlaDueDate("2027-01-08", "FINGERPRINT")).toBe("2027-01-13");
  });

  it("returns signed working-day differences without weekend drift", () => {
    // From Mon 2027-01-11 to Thu 2027-01-07 is -2 working days (Fri Jan 8, Mon Jan 11)
    expect(workingDaysBetween("2027-01-11", "2027-01-07")).toBe(-2);
    // From Mon 2027-01-11 to Wed 2027-01-13 is +2 working days
    expect(workingDaysBetween("2027-01-11", "2027-01-13")).toBe(2);
    // Equal dates
    expect(workingDaysBetween("2027-01-11", "2027-01-11")).toBe(0);
    // Over weekend: Fri 2027-01-08 to Mon 2027-01-11 is 1 working day
    expect(workingDaysBetween("2027-01-08", "2027-01-11")).toBe(1);
  });

  it("rejects impossible calendar dates like Feb 30", () => {
    expect(() => parseIsoDate("2027-02-30")).toThrow();
    expect(() => parseIsoDate("11-01-2027")).toThrow();
  });
});
