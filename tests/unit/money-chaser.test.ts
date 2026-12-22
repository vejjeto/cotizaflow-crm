import {
  buildChaserReminder,
  computeChaserStage,
  computeDaysOverdue,
} from "@/core/chaser";
import {
  applyBpsCents,
  calculateBalanceCents,
  calculateLineTotalCents,
  calculateQuoteTotals,
  formatCents,
} from "@/core/money";
import { resolveDbPath } from "@/db";
import { describe, expect, it } from "vitest";

describe("Exact integer-cent money math", () => {
  it("computes subtotal, discount, tax, and total without floating-point drift", () => {
    const totals = calculateQuoteTotals(
      [
        { quantity: 3, unitPriceCents: 1999 },
        { quantity: 1, unitPriceCents: 10001 },
      ],
      500, // 5%
      1600, // 16%
    );

    // subtotal = 5997 + 10001 = 15998
    // discount = round(15998 * 500 / 10000) = round(799.9) = 800
    // taxable = 15198
    // tax = round(15198 * 1600 / 10000) = round(2431.68) = 2432
    // total = 17630
    expect(totals).toEqual({
      subtotalCents: 15998,
      discountCents: 800,
      taxableCents: 15198,
      taxCents: 2432,
      totalCents: 17630,
    });
  });

  it("handles exact half-up rounding and balance calculation", () => {
    expect(applyBpsCents(1, 5000)).toBe(1);
    expect(calculateLineTotalCents(10, 333)).toBe(3330);
    expect(calculateBalanceCents(10000, 3500)).toBe(6500);
    expect(calculateBalanceCents(10000, 10000)).toBe(0);
    expect(formatCents(123456)).toBe("$1,234.56");
  });

  it("rejects non-integer or out-of-range inputs", () => {
    expect(() => calculateLineTotalCents(0, 100)).toThrow(RangeError);
    expect(() => applyBpsCents(1000, 10001)).toThrow(RangeError);
    expect(() => resolveDbPath("postgres://user:pass@localhost/db")).toThrow(
      /Unsupported DATABASE_URL protocol/,
    );
  });
});

describe("Invoice Chaser escalation stages & templates", () => {
  const fixedNow = new Date("2026-06-20T12:00:00.000Z");

  it("classifies upcoming, overdue_3d, overdue_7d, and overdue_15d stages accurately", () => {
    expect(computeDaysOverdue("2026-06-23", fixedNow)).toBe(-3);
    expect(computeChaserStage("2026-06-23", fixedNow)).toBe("upcoming");
    expect(computeChaserStage("2026-06-18", fixedNow)).toBe("upcoming");
    expect(computeChaserStage("2026-06-17", fixedNow)).toBe("overdue_3d");
    expect(computeChaserStage("2026-06-13", fixedNow)).toBe("overdue_7d");
    expect(computeChaserStage("2026-06-05", fixedNow)).toBe("overdue_15d");
  });

  it("builds escalating WhatsApp wa.me and email templates with exact balance", () => {
    const reminder = buildChaserReminder(
      {
        invoiceNumber: "FAC-2026-099",
        clientName: "Taller Demo",
        clientPhone: "+52 1 55-1234-5678",
        totalCents: 150000,
        paidCents: 50000,
        dueDate: "2026-06-01",
      },
      fixedNow,
    );

    expect(reminder.stage).toBe("overdue_15d");
    expect(reminder.daysOverdue).toBe(19);
    expect(reminder.balanceCents).toBe(100000);
    expect(reminder.whatsappPhone).toBe("5215512345678");
    expect(reminder.whatsappUrl).toContain("https://wa.me/5215512345678?text=");
    expect(reminder.whatsappMessage).toContain("$1,000.00");
    expect(reminder.emailSubject).toContain("URGENTE");
    expect(reminder.emailBody).toContain("FAC-2026-099");
  });
});
