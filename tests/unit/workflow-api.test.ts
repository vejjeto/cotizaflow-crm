import { POST as chaseInvoiceRoute } from "@/app/api/invoices/[id]/chase/route";
import { POST as recordPaymentRoute } from "@/app/api/invoices/[id]/payments/route";
import { POST as approveQuoteRoute } from "@/app/api/quotes/[id]/approve/route";
import { POST as convertQuoteRoute } from "@/app/api/quotes/[id]/convert/route";
import { GET as getPdfRoute } from "@/app/api/quotes/[id]/pdf/route";
import { POST as createQuoteRoute } from "@/app/api/quotes/route";
import { generateQuotePdfBuffer } from "@/core/pdf";
import {
  DomainError,
  approveQuote,
  chaseInvoice,
  convertQuoteToInvoice,
  createQuote,
  getQuoteByIdOrToken,
  getQuoteByTokenAndMarkViewed,
  listCatalog,
  listInvoices,
  listQuotes,
  recordInvoicePayment,
} from "@/core/workflow";
import { createDatabase } from "@/db";
import { seedDatabase } from "@/db/seed";
import { describe, expect, it } from "vitest";

const VALID_PNG_SIG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

describe("CotizaFlow CRM workflow invariants & PDF generation", () => {
  it("seeds idempotently with 6 catalog items, 6 quotes, and 5 invoices", () => {
    const ctx = createDatabase(":memory:");
    const first = seedDatabase(ctx);
    const second = seedDatabase(ctx);

    expect(first.seeded).toBe(true);
    expect(second.seeded).toBe(false);
    expect(listCatalog(ctx)).toHaveLength(6);
    expect(listQuotes(ctx)).toHaveLength(6);
    expect(listInvoices(ctx)).toHaveLength(5);
    ctx.sqlite.close();
  });

  it("marks public quote viewed on first visit and captures canvas signature approval", () => {
    const ctx = createDatabase(":memory:");
    seedDatabase(ctx);

    const viewed = getQuoteByTokenAndMarkViewed(ctx, "demo-quote-01");
    expect(viewed).not.toBeNull();
    expect(viewed?.status).toBe("viewed");
    expect(viewed?.viewedAt).toBeTruthy();

    const approved = approveQuote(ctx, "demo-quote-01", {
      signerName: "Ing. Roberto Vega",
      signatureDataUrl: VALID_PNG_SIG,
    });
    expect(approved.status).toBe("approved");
    expect(approved.signerName).toBe("Ing. Roberto Vega");
    expect(approved.signatureDataUrl).toBe(VALID_PNG_SIG);
    expect(approved.approvedAt).toBeTruthy();

    // Second approval must fail with 409 Conflict
    let conflictErr: unknown;
    try {
      approveQuote(ctx, "demo-quote-01", {
        signerName: "Duplicado",
        signatureDataUrl: VALID_PNG_SIG,
      });
    } catch (err) {
      conflictErr = err;
    }
    expect(conflictErr).toBeInstanceOf(DomainError);
    expect((conflictErr as DomainError).status).toBe(409);
    ctx.sqlite.close();
  });

  it("enforces atomic 1-to-1 quote-to-invoice conversion with 409 guards", () => {
    const ctx = createDatabase(":memory:");
    seedDatabase(ctx);

    const created = createQuote(ctx, {
      clientName: "Cliente Pruebas S.A.",
      clientEmail: "cliente@pruebas.mx",
      clientPhone: "+5215511112222",
      title: "Servicio de Instalación",
      status: "sent",
      discountBps: 0,
      taxBps: 1600,
      items: [
        { description: "Instalación base", quantity: 2, unitPriceCents: 50000 },
      ],
    });
    expect(created.totalCents).toBe(116000);

    // Converting before approval must return 409 QUOTE_NOT_APPROVED
    let notApprovedErr: unknown;
    try {
      convertQuoteToInvoice(ctx, created.id);
    } catch (err) {
      notApprovedErr = err;
    }
    expect(notApprovedErr).toBeInstanceOf(DomainError);
    expect((notApprovedErr as DomainError).status).toBe(409);
    expect((notApprovedErr as DomainError).code).toBe("QUOTE_NOT_APPROVED");

    // Approve then convert
    approveQuote(ctx, created.publicToken, {
      signerName: "Ana Torres",
      signatureDataUrl: VALID_PNG_SIG,
    });
    const invoice = convertQuoteToInvoice(ctx, created.id);
    expect(invoice.totalCents).toBe(116000);
    expect(invoice.quoteId).toBe(created.id);
    expect(invoice.status).toBe("unpaid");

    // Second conversion must fail cleanly with 409 QUOTE_ALREADY_INVOICED
    let duplicateErr: unknown;
    try {
      convertQuoteToInvoice(ctx, created.id);
    } catch (err) {
      duplicateErr = err;
    }
    expect(duplicateErr).toBeInstanceOf(DomainError);
    expect((duplicateErr as DomainError).status).toBe(409);
    expect((duplicateErr as DomainError).code).toBe("QUOTE_ALREADY_INVOICED");
    ctx.sqlite.close();
  });

  it("handles partial payments, full settlement, and rejects overpayment with 422", () => {
    const ctx = createDatabase(":memory:");
    seedDatabase(ctx);

    const inv = convertQuoteToInvoice(ctx, "qt-demo-03");
    const half = Math.floor(inv.totalCents / 2);
    const remainder = inv.totalCents - half;

    // Partial payment
    const partial = recordInvoicePayment(ctx, inv.id, {
      amountCents: half,
      method: "transfer",
      reference: "SPEI-001",
    });
    expect(partial.invoice.status).toBe("partial");
    expect(partial.invoice.paidCents).toBe(half);
    expect(partial.invoice.balanceCents).toBe(remainder);

    // Overpayment guard -> 422
    let overpayErr: unknown;
    try {
      recordInvoicePayment(ctx, inv.id, {
        amountCents: remainder + 1,
        method: "card",
        reference: "OVER-001",
      });
    } catch (err) {
      overpayErr = err;
    }
    expect(overpayErr).toBeInstanceOf(DomainError);
    expect((overpayErr as DomainError).status).toBe(422);
    expect((overpayErr as DomainError).code).toBe("OVERPAYMENT_NOT_ALLOWED");

    // Exact remaining payment -> transitions to paid
    const settled = recordInvoicePayment(ctx, inv.id, {
      amountCents: remainder,
      method: "cash",
      reference: "LIQ-002",
    });
    expect(settled.invoice.status).toBe("paid");
    expect(settled.invoice.balanceCents).toBe(0);
    ctx.sqlite.close();
  });

  it("logs invoice chase reminder and increments chaseCount", () => {
    const ctx = createDatabase(":memory:");
    seedDatabase(ctx);

    const before = listInvoices(ctx).find((i) => i.id === "inv-demo-04")!;
    const chased = chaseInvoice(ctx, "inv-demo-04");
    expect(chased.invoice.chaseCount).toBe(before.chaseCount + 1);
    expect(chased.invoice.lastChasedAt).toBeTruthy();
    expect(chased.reminder.whatsappUrl).toContain("https://wa.me/");
    ctx.sqlite.close();
  });

  it("generates valid %PDF- bytes from core generator and API PDF route", async () => {
    const ctx = createDatabase(":memory:");
    seedDatabase(ctx);
    const quote = getQuoteByIdOrToken(ctx, "demo-quote-01")!;

    const bytes = await generateQuotePdfBuffer(quote);
    expect(bytes.length).toBeGreaterThan(200);
    expect(Buffer.from(bytes.subarray(0, 5)).toString("ascii")).toBe("%PDF-");

    const response = await getPdfRoute(
      new Request("http://localhost:3013/api/quotes/demo-quote-01/pdf"),
      { params: Promise.resolve({ id: "demo-quote-01" }) },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("application/pdf");
    const routeBuf = Buffer.from(await response.arrayBuffer());
    expect(routeBuf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    ctx.sqlite.close();
  });

  it("executes full HTTP lifecycle (create -> approve -> convert -> payment 422 -> chase) via API route handlers", async () => {
    const createRes = await createQuoteRoute(
      new Request("http://localhost:3013/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName: "Constructora API Test",
          clientEmail: "api@constructora.mx",
          clientPhone: "+521550001122",
          title: "Instalación Eléctrica API",
          discountBps: 0,
          taxBps: 1600,
          items: [
            {
              description: "Tablero trifásico",
              quantity: 1,
              unitPriceCents: 100000,
            },
          ],
        }),
      }),
    );
    expect(createRes.status).toBe(201);
    const { quote } = (await createRes.json()) as {
      quote: { id: string; publicToken: string; totalCents: number };
    };
    expect(quote.totalCents).toBe(116000);

    // Approve via HTTP route
    const approveRes = await approveQuoteRoute(
      new Request(
        `http://localhost:3013/api/quotes/${quote.publicToken}/approve`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            signerName: "Luis API",
            signatureDataUrl: VALID_PNG_SIG,
          }),
        },
      ),
      { params: Promise.resolve({ id: quote.publicToken }) },
    );
    expect(approveRes.status).toBe(200);

    // Convert via HTTP route
    const convertRes = await convertQuoteRoute(
      new Request(`http://localhost:3013/api/quotes/${quote.id}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dueInDays: 10 }),
      }),
      { params: Promise.resolve({ id: quote.id }) },
    );
    expect(convertRes.status).toBe(201);
    const { invoice } = (await convertRes.json()) as {
      invoice: { id: string; totalCents: number };
    };

    // Duplicate convert -> 409 RFC 7807
    const dupConvertRes = await convertQuoteRoute(
      new Request(`http://localhost:3013/api/quotes/${quote.id}/convert`, {
        method: "POST",
      }),
      { params: Promise.resolve({ id: quote.id }) },
    );
    expect(dupConvertRes.status).toBe(409);
    expect(dupConvertRes.headers.get("content-type")).toContain(
      "application/problem+json",
    );

    // Overpayment -> 422 RFC 7807
    const overpayRes = await recordPaymentRoute(
      new Request(`http://localhost:3013/api/invoices/${invoice.id}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountCents: invoice.totalCents + 100,
          method: "transfer",
          reference: "BAD-OVERPAY",
        }),
      }),
      { params: Promise.resolve({ id: invoice.id }) },
    );
    expect(overpayRes.status).toBe(422);

    // Chase via HTTP route
    const chaseRes = await chaseInvoiceRoute(
      new Request(`http://localhost:3013/api/invoices/${invoice.id}/chase`, {
        method: "POST",
      }),
      { params: Promise.resolve({ id: invoice.id }) },
    );
    expect(chaseRes.status).toBe(200);
    const chaseBody = (await chaseRes.json()) as {
      reminder: { whatsappUrl: string };
    };
    expect(chaseBody.reminder.whatsappUrl).toContain("https://wa.me/");
  });
});
