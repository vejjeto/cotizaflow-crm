export interface LineItemInput {
  quantity: number;
  unitPriceCents: number;
}

export interface QuoteTotals {
  subtotalCents: number;
  discountCents: number;
  taxableCents: number;
  taxCents: number;
  totalCents: number;
}

function assertNonNegativeSafeInt(value: number, label: string): void {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError(`${label} must be a non-negative safe integer`);
  }
}

export function calculateLineTotalCents(
  quantity: number,
  unitPriceCents: number,
): number {
  if (!Number.isSafeInteger(quantity) || quantity <= 0) {
    throw new RangeError("quantity must be a positive safe integer");
  }
  assertNonNegativeSafeInt(unitPriceCents, "unitPriceCents");
  const total = quantity * unitPriceCents;
  if (!Number.isSafeInteger(total)) {
    throw new RangeError("lineTotalCents exceeds safe integer range");
  }
  return total;
}

/**
 * Exact half-up basis point calculation: round(amount * bps / 10000) using integer math.
 */
export function applyBpsCents(amountCents: number, bps: number): number {
  assertNonNegativeSafeInt(amountCents, "amountCents");
  if (!Number.isSafeInteger(bps) || bps < 0 || bps > 10_000) {
    throw new RangeError("bps must be an integer between 0 and 10000");
  }
  return Math.floor((amountCents * bps + 5_000) / 10_000);
}

export function calculateQuoteTotals(
  items: readonly LineItemInput[],
  discountBps = 0,
  taxBps = 1600,
): QuoteTotals {
  let subtotalCents = 0;
  for (const item of items) {
    subtotalCents += calculateLineTotalCents(
      item.quantity,
      item.unitPriceCents,
    );
  }
  const discountCents = applyBpsCents(subtotalCents, discountBps);
  const taxableCents = subtotalCents - discountCents;
  const taxCents = applyBpsCents(taxableCents, taxBps);
  const totalCents = taxableCents + taxCents;

  return {
    subtotalCents,
    discountCents,
    taxableCents,
    taxCents,
    totalCents,
  };
}

export function calculateBalanceCents(
  totalCents: number,
  paidCents: number,
): number {
  assertNonNegativeSafeInt(totalCents, "totalCents");
  assertNonNegativeSafeInt(paidCents, "paidCents");
  return Math.max(0, totalCents - paidCents);
}

export function formatCents(cents: number, locale = "es-MX"): string {
  const safeCents = Number.isFinite(cents) ? Math.trunc(cents) : 0;
  const negative = safeCents < 0;
  const abs = Math.abs(safeCents);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  const formattedWhole = whole.toLocaleString(locale);
  return `${negative ? "-" : ""}$${formattedWhole}.${frac}`;
}
