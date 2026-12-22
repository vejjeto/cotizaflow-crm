import { randomBytes, randomUUID } from "node:crypto";
import { z } from "zod";
import type { DatabaseContext } from "../db";
import {
  type ChaserReminder,
  buildChaserReminder,
  computeDaysOverdue,
} from "./chaser";
import {
  calculateBalanceCents,
  calculateLineTotalCents,
  calculateQuoteTotals,
} from "./money";

export class DomainError extends Error {
  readonly status: number;
  readonly code: string;
  readonly title: string;

  constructor(options: {
    status: number;
    code: string;
    title: string;
    detail: string;
  }) {
    super(options.detail);
    this.name = "DomainError";
    this.status = options.status;
    this.code = options.code;
    this.title = options.title;
  }
}

export const QuoteItemInputSchema = z.object({
  description: z.string().trim().min(2).max(240),
  quantity: z.number().int().min(1).max(100_000),
  unitPriceCents: z.number().int().min(0).max(1_000_000_000),
});

export const CreateQuoteInputSchema = z.object({
  clientName: z.string().trim().min(2).max(120),
  clientEmail: z.string().trim().email().max(160),
  clientPhone: z.string().trim().min(7).max(32),
  title: z.string().trim().min(3).max(180),
  status: z.enum(["draft", "sent"]).default("sent"),
  discountBps: z.number().int().min(0).max(10_000).default(0),
  taxBps: z.number().int().min(0).max(10_000).default(1600),
  validUntil: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  items: z.array(QuoteItemInputSchema).min(1).max(50),
});

export type CreateQuoteInput = z.infer<typeof CreateQuoteInputSchema>;

export const ApproveQuoteInputSchema = z.object({
  signerName: z.string().trim().min(2).max(120),
  signatureDataUrl: z
    .string()
    .trim()
    .min(24)
    .max(500_000)
    .refine(
      (val) =>
        val.startsWith("data:image/png;base64,") ||
        val.startsWith("data:image/svg+xml;base64,") ||
        val.startsWith("data:image/jpeg;base64,") ||
        val.startsWith("data:image/webp;base64,"),
      "signatureDataUrl debe ser una imagen Data URL válida (PNG/SVG/JPEG/WEBP)",
    ),
});

export type ApproveQuoteInput = z.infer<typeof ApproveQuoteInputSchema>;

export const RecordPaymentInputSchema = z.object({
  amountCents: z.number().int().min(1).max(1_000_000_000),
  method: z.enum(["transfer", "card", "cash"]),
  reference: z.string().trim().min(1).max(120).default("PAGO-MANUAL"),
});

export type RecordPaymentInput = z.infer<typeof RecordPaymentInputSchema>;

export const ConvertQuoteInputSchema = z.object({
  dueInDays: z.number().int().min(1).max(180).default(15),
});

export interface CatalogItemDto {
  id: string;
  name: string;
  description: string;
  unitPriceCents: number;
  unitLabel: string;
}

export interface QuoteItemDto {
  id: string;
  quoteId: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
}

export type QuoteStatus =
  | "draft"
  | "sent"
  | "viewed"
  | "approved"
  | "invoiced"
  | "rejected";

export interface QuoteDto {
  id: string;
  quoteNumber: string;
  publicToken: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  title: string;
  status: QuoteStatus;
  subtotalCents: number;
  discountBps: number;
  taxBps: number;
  totalCents: number;
  validUntil: string;
  viewedAt: string | null;
  approvedAt: string | null;
  signerName: string | null;
  signatureDataUrl: string | null;
  createdAt: string;
  invoiceId: string | null;
  items: QuoteItemDto[];
}

export type InvoiceStatus = "unpaid" | "partial" | "paid" | "overdue";

export interface InvoicePaymentDto {
  id: string;
  invoiceId: string;
  amountCents: number;
  method: "transfer" | "card" | "cash";
  reference: string;
  createdAt: string;
}

export interface InvoiceDto {
  id: string;
  invoiceNumber: string;
  quoteId: string | null;
  clientName: string;
  clientPhone: string;
  status: InvoiceStatus;
  totalCents: number;
  paidCents: number;
  balanceCents: number;
  dueDate: string;
  lastChasedAt: string | null;
  chaseCount: number;
  createdAt: string;
  payments: InvoicePaymentDto[];
  chaser: ChaserReminder | null;
}

export interface AnalyticsDto {
  pipelineQuotedCents: number;
  approvalRatePct: number;
  approvedQuotesCount: number;
  totalQuotesCount: number;
  collectedCents: number;
  pendingCents: number;
  overdueCents: number;
  invoicesCount: number;
  overdueInvoicesCount: number;
  revenueByBucket: Array<{
    name: string;
    collectedCents: number;
    pendingCents: number;
  }>;
  quotesByStatus: Record<QuoteStatus, number>;
}

interface RawQuoteRow {
  id: string;
  quote_number: string;
  public_token: string;
  client_name: string;
  client_email: string;
  client_phone: string;
  title: string;
  status: QuoteStatus;
  subtotal_cents: number;
  discount_bps: number;
  tax_bps: number;
  total_cents: number;
  valid_until: string;
  viewed_at: string | null;
  approved_at: string | null;
  signer_name: string | null;
  signature_data_url: string | null;
  created_at: string;
  invoice_id?: string | null;
}

interface RawQuoteItemRow {
  id: string;
  quote_id: string;
  description: string;
  quantity: number;
  unit_price_cents: number;
  line_total_cents: number;
}

interface RawInvoiceRow {
  id: string;
  invoice_number: string;
  quote_id: string | null;
  client_name: string;
  client_phone: string;
  status: InvoiceStatus;
  total_cents: number;
  paid_cents: number;
  due_date: string;
  last_chased_at: string | null;
  chase_count: number;
  created_at: string;
}

interface RawPaymentRow {
  id: string;
  invoice_id: string;
  amount_cents: number;
  method: "transfer" | "card" | "cash";
  reference: string;
  created_at: string;
}

function mapQuoteItem(row: RawQuoteItemRow): QuoteItemDto {
  return {
    id: row.id,
    quoteId: row.quote_id,
    description: row.description,
    quantity: Number(row.quantity),
    unitPriceCents: Number(row.unit_price_cents),
    lineTotalCents: Number(row.line_total_cents),
  };
}

function mapQuote(row: RawQuoteRow, items: QuoteItemDto[]): QuoteDto {
  return {
    id: row.id,
    quoteNumber: row.quote_number,
    publicToken: row.public_token,
    clientName: row.client_name,
    clientEmail: row.client_email,
    clientPhone: row.client_phone,
    title: row.title,
    status: row.status,
    subtotalCents: Number(row.subtotal_cents),
    discountBps: Number(row.discount_bps),
    taxBps: Number(row.tax_bps),
    totalCents: Number(row.total_cents),
    validUntil: row.valid_until,
    viewedAt: row.viewed_at ?? null,
    approvedAt: row.approved_at ?? null,
    signerName: row.signer_name ?? null,
    signatureDataUrl: row.signature_data_url ?? null,
    createdAt: row.created_at,
    invoiceId: row.invoice_id ?? null,
    items,
  };
}

function deriveEffectiveInvoiceStatus(
  row: RawInvoiceRow,
  now: Date = new Date(),
): InvoiceStatus {
  const total = Number(row.total_cents);
  const paid = Number(row.paid_cents);
  if (paid >= total) return "paid";
  if (computeDaysOverdue(row.due_date, now) > 0) return "overdue";
  if (paid > 0) return "partial";
  return "unpaid";
}

function mapInvoice(
  row: RawInvoiceRow,
  payments: InvoicePaymentDto[],
  now: Date = new Date(),
): InvoiceDto {
  const totalCents = Number(row.total_cents);
  const paidCents = Number(row.paid_cents);
  const balanceCents = calculateBalanceCents(totalCents, paidCents);
  const status = deriveEffectiveInvoiceStatus(row, now);

  return {
    id: row.id,
    invoiceNumber: row.invoice_number,
    quoteId: row.quote_id ?? null,
    clientName: row.client_name,
    clientPhone: row.client_phone,
    status,
    totalCents,
    paidCents,
    balanceCents,
    dueDate: row.due_date,
    lastChasedAt: row.last_chased_at ?? null,
    chaseCount: Number(row.chase_count),
    createdAt: row.created_at,
    payments,
    chaser:
      status === "paid"
        ? null
        : buildChaserReminder(
            {
              invoiceNumber: row.invoice_number,
              clientName: row.client_name,
              clientPhone: row.client_phone,
              totalCents,
              paidCents,
              dueDate: row.due_date,
            },
            now,
          ),
  };
}

function nextSequenceNumber(
  ctx: DatabaseContext,
  table: "quotes" | "invoices",
  column: "quote_number" | "invoice_number",
  prefix: "COT" | "FAC",
  year: number,
): string {
  const pattern = `${prefix}-${year}-%`;
  const row = ctx.sqlite
    .prepare(
      `SELECT ${column} AS code FROM ${table} WHERE ${column} LIKE ? ORDER BY ${column} DESC LIMIT 1`,
    )
    .get(pattern) as { code?: string } | undefined;

  let next = 1;
  if (row?.code) {
    const parts = row.code.split("-");
    const lastPart = parts[2];
    const parsed = lastPart ? Number.parseInt(lastPart, 10) : Number.NaN;
    if (Number.isFinite(parsed) && parsed >= 1) {
      next = parsed + 1;
    }
  }
  return `${prefix}-${year}-${String(next).padStart(3, "0")}`;
}

export function listCatalog(ctx: DatabaseContext): CatalogItemDto[] {
  const rows = ctx.sqlite
    .prepare(
      "SELECT id, name, description, unit_price_cents, unit_label FROM catalog_items ORDER BY name ASC",
    )
    .all() as Array<{
    id: string;
    name: string;
    description: string;
    unit_price_cents: number;
    unit_label: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    unitPriceCents: Number(r.unit_price_cents),
    unitLabel: r.unit_label,
  }));
}

export function listQuotes(ctx: DatabaseContext): QuoteDto[] {
  const quoteRows = ctx.sqlite
    .prepare(
      `SELECT q.*, i.id AS invoice_id
       FROM quotes q
       LEFT JOIN invoices i ON i.quote_id = q.id
       ORDER BY q.created_at DESC`,
    )
    .all() as unknown as RawQuoteRow[];

  const itemRows = ctx.sqlite
    .prepare("SELECT * FROM quote_items ORDER BY id ASC")
    .all() as unknown as RawQuoteItemRow[];

  const itemsByQuote = new Map<string, QuoteItemDto[]>();
  for (const raw of itemRows) {
    const mapped = mapQuoteItem(raw);
    const list = itemsByQuote.get(mapped.quoteId) ?? [];
    list.push(mapped);
    itemsByQuote.set(mapped.quoteId, list);
  }

  return quoteRows.map((q) => mapQuote(q, itemsByQuote.get(q.id) ?? []));
}

export function getQuoteByIdOrToken(
  ctx: DatabaseContext,
  idOrToken: string,
): QuoteDto | null {
  const row = ctx.sqlite
    .prepare(
      `SELECT q.*, i.id AS invoice_id
       FROM quotes q
       LEFT JOIN invoices i ON i.quote_id = q.id
       WHERE q.public_token = ? OR q.id = ?
       LIMIT 1`,
    )
    .get(idOrToken, idOrToken) as unknown as RawQuoteRow | undefined;

  if (!row) return null;

  const items = (
    ctx.sqlite
      .prepare("SELECT * FROM quote_items WHERE quote_id = ? ORDER BY id ASC")
      .all(row.id) as unknown as RawQuoteItemRow[]
  ).map(mapQuoteItem);

  return mapQuote(row, items);
}

export function getQuoteByTokenAndMarkViewed(
  ctx: DatabaseContext,
  tokenOrId: string,
): QuoteDto | null {
  ctx.sqlite.exec("BEGIN IMMEDIATE TRANSACTION;");
  try {
    const existing = ctx.sqlite
      .prepare(
        `SELECT q.*, i.id AS invoice_id
         FROM quotes q
         LEFT JOIN invoices i ON i.quote_id = q.id
         WHERE q.public_token = ? OR q.id = ?
         LIMIT 1`,
      )
      .get(tokenOrId, tokenOrId) as unknown as RawQuoteRow | undefined;

    if (!existing) {
      ctx.sqlite.exec("ROLLBACK;");
      return null;
    }

    let viewedAt = existing.viewed_at;
    let status = existing.status;

    if (!viewedAt && (status === "sent" || status === "draft")) {
      viewedAt = new Date().toISOString();
      status = "viewed";
      ctx.sqlite
        .prepare("UPDATE quotes SET viewed_at = ?, status = ? WHERE id = ?")
        .run(viewedAt, status, existing.id);
    }

    const items = (
      ctx.sqlite
        .prepare("SELECT * FROM quote_items WHERE quote_id = ? ORDER BY id ASC")
        .all(existing.id) as unknown as RawQuoteItemRow[]
    ).map(mapQuoteItem);

    ctx.sqlite.exec("COMMIT;");
    return mapQuote({ ...existing, viewed_at: viewedAt, status }, items);
  } catch (error) {
    ctx.sqlite.exec("ROLLBACK;");
    throw error;
  }
}

export function createQuote(
  ctx: DatabaseContext,
  input: CreateQuoteInput,
): QuoteDto {
  const totals = calculateQuoteTotals(
    input.items,
    input.discountBps,
    input.taxBps,
  );
  const now = new Date();
  const createdAt = now.toISOString();
  const validDate = new Date(now);
  validDate.setUTCDate(validDate.getUTCDate() + 15);
  const validUntil = input.validUntil ?? validDate.toISOString().slice(0, 10);

  const id = `qt-${randomUUID().slice(0, 12)}`;
  const publicToken = `q-${randomBytes(6).toString("hex")}`;

  ctx.sqlite.exec("BEGIN IMMEDIATE TRANSACTION;");
  try {
    const quoteNumber = nextSequenceNumber(
      ctx,
      "quotes",
      "quote_number",
      "COT",
      now.getUTCFullYear(),
    );

    ctx.sqlite
      .prepare(
        `INSERT INTO quotes (
          id, quote_number, public_token, client_name, client_email, client_phone,
          title, status, subtotal_cents, discount_bps, tax_bps, total_cents,
          valid_until, viewed_at, approved_at, signer_name, signature_data_url, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, NULL, ?)`,
      )
      .run(
        id,
        quoteNumber,
        publicToken,
        input.clientName,
        input.clientEmail,
        input.clientPhone,
        input.title,
        input.status,
        totals.subtotalCents,
        input.discountBps,
        input.taxBps,
        totals.totalCents,
        validUntil,
        createdAt,
      );

    const insertItem = ctx.sqlite.prepare(
      `INSERT INTO quote_items (
        id, quote_id, description, quantity, unit_price_cents, line_total_cents
      ) VALUES (?, ?, ?, ?, ?, ?)`,
    );

    const createdItems: QuoteItemDto[] = [];
    for (let i = 0; i < input.items.length; i++) {
      const item = input.items[i]!;
      const itemId = `qi-${randomUUID().slice(0, 10)}`;
      const lineTotalCents = calculateLineTotalCents(
        item.quantity,
        item.unitPriceCents,
      );
      insertItem.run(
        itemId,
        id,
        item.description,
        item.quantity,
        item.unitPriceCents,
        lineTotalCents,
      );
      createdItems.push({
        id: itemId,
        quoteId: id,
        description: item.description,
        quantity: item.quantity,
        unitPriceCents: item.unitPriceCents,
        lineTotalCents,
      });
    }

    ctx.sqlite.exec("COMMIT;");

    return {
      id,
      quoteNumber,
      publicToken,
      clientName: input.clientName,
      clientEmail: input.clientEmail,
      clientPhone: input.clientPhone,
      title: input.title,
      status: input.status,
      subtotalCents: totals.subtotalCents,
      discountBps: input.discountBps,
      taxBps: input.taxBps,
      totalCents: totals.totalCents,
      validUntil,
      viewedAt: null,
      approvedAt: null,
      signerName: null,
      signatureDataUrl: null,
      createdAt,
      invoiceId: null,
      items: createdItems,
    };
  } catch (error) {
    ctx.sqlite.exec("ROLLBACK;");
    throw error;
  }
}

export function approveQuote(
  ctx: DatabaseContext,
  tokenOrId: string,
  input: ApproveQuoteInput,
): QuoteDto {
  ctx.sqlite.exec("BEGIN IMMEDIATE TRANSACTION;");
  try {
    const existing = ctx.sqlite
      .prepare(
        `SELECT q.*, i.id AS invoice_id
         FROM quotes q
         LEFT JOIN invoices i ON i.quote_id = q.id
         WHERE q.public_token = ? OR q.id = ?
         LIMIT 1`,
      )
      .get(tokenOrId, tokenOrId) as unknown as RawQuoteRow | undefined;

    if (!existing) {
      ctx.sqlite.exec("ROLLBACK;");
      throw new DomainError({
        status: 404,
        code: "QUOTE_NOT_FOUND",
        title: "Cotización no encontrada",
        detail: `No existe ninguna cotización con identificador '${tokenOrId}'.`,
      });
    }

    if (existing.status === "approved" || existing.status === "invoiced") {
      ctx.sqlite.exec("ROLLBACK;");
      throw new DomainError({
        status: 409,
        code: "QUOTE_ALREADY_APPROVED",
        title: "Cotización ya aprobada",
        detail: `La cotización ${existing.quote_number} ya se encuentra en estado '${existing.status}'.`,
      });
    }

    if (existing.status === "rejected") {
      ctx.sqlite.exec("ROLLBACK;");
      throw new DomainError({
        status: 409,
        code: "QUOTE_REJECTED",
        title: "Cotización rechazada",
        detail: `La cotización ${existing.quote_number} fue rechazada y no puede firmarse.`,
      });
    }

    const nowIso = new Date().toISOString();
    const viewedAt = existing.viewed_at ?? nowIso;

    ctx.sqlite
      .prepare(
        `UPDATE quotes
         SET status = 'approved',
             viewed_at = ?,
             approved_at = ?,
             signer_name = ?,
             signature_data_url = ?
         WHERE id = ?`,
      )
      .run(
        viewedAt,
        nowIso,
        input.signerName,
        input.signatureDataUrl,
        existing.id,
      );

    const items = (
      ctx.sqlite
        .prepare("SELECT * FROM quote_items WHERE quote_id = ? ORDER BY id ASC")
        .all(existing.id) as unknown as RawQuoteItemRow[]
    ).map(mapQuoteItem);

    ctx.sqlite.exec("COMMIT;");

    return mapQuote(
      {
        ...existing,
        status: "approved",
        viewed_at: viewedAt,
        approved_at: nowIso,
        signer_name: input.signerName,
        signature_data_url: input.signatureDataUrl,
      },
      items,
    );
  } catch (error) {
    if (error instanceof DomainError) throw error;
    try {
      ctx.sqlite.exec("ROLLBACK;");
    } catch {
      // transaction already rolled back
    }
    throw error;
  }
}

export function convertQuoteToInvoice(
  ctx: DatabaseContext,
  quoteIdOrToken: string,
  options?: { dueInDays?: number },
): InvoiceDto {
  const dueInDays = options?.dueInDays ?? 15;
  const now = new Date();
  const createdAt = now.toISOString();
  const dueDateObj = new Date(now);
  dueDateObj.setUTCDate(dueDateObj.getUTCDate() + dueInDays);
  const dueDate = dueDateObj.toISOString().slice(0, 10);

  ctx.sqlite.exec("BEGIN IMMEDIATE TRANSACTION;");
  try {
    const quote = ctx.sqlite
      .prepare("SELECT * FROM quotes WHERE id = ? OR public_token = ? LIMIT 1")
      .get(quoteIdOrToken, quoteIdOrToken) as unknown as
      | RawQuoteRow
      | undefined;

    if (!quote) {
      ctx.sqlite.exec("ROLLBACK;");
      throw new DomainError({
        status: 404,
        code: "QUOTE_NOT_FOUND",
        title: "Cotización no encontrada",
        detail: `No existe la cotización '${quoteIdOrToken}'.`,
      });
    }

    const existingInvoice = ctx.sqlite
      .prepare("SELECT id, invoice_number FROM invoices WHERE quote_id = ?")
      .get(quote.id) as { id: string; invoice_number: string } | undefined;

    if (existingInvoice || quote.status === "invoiced") {
      ctx.sqlite.exec("ROLLBACK;");
      throw new DomainError({
        status: 409,
        code: "QUOTE_ALREADY_INVOICED",
        title: "Cotización ya facturada",
        detail: `La cotización ${quote.quote_number} ya fue convertida${existingInvoice ? ` a la factura ${existingInvoice.invoice_number}` : ""}.`,
      });
    }

    if (quote.status !== "approved") {
      ctx.sqlite.exec("ROLLBACK;");
      throw new DomainError({
        status: 409,
        code: "QUOTE_NOT_APPROVED",
        title: "Cotización no aprobada",
        detail: `La cotización ${quote.quote_number} está en estado '${quote.status}'. Requiere firma y aprobación del cliente antes de convertirse en factura.`,
      });
    }

    const invoiceId = `inv-${randomUUID().slice(0, 12)}`;
    const invoiceNumber = nextSequenceNumber(
      ctx,
      "invoices",
      "invoice_number",
      "FAC",
      now.getUTCFullYear(),
    );

    ctx.sqlite
      .prepare(
        `INSERT INTO invoices (
          id, invoice_number, quote_id, client_name, client_phone, status,
          total_cents, paid_cents, due_date, last_chased_at, chase_count, created_at
        ) VALUES (?, ?, ?, ?, ?, 'unpaid', ?, 0, ?, NULL, 0, ?)`,
      )
      .run(
        invoiceId,
        invoiceNumber,
        quote.id,
        quote.client_name,
        quote.client_phone,
        Number(quote.total_cents),
        dueDate,
        createdAt,
      );

    ctx.sqlite
      .prepare("UPDATE quotes SET status = 'invoiced' WHERE id = ?")
      .run(quote.id);

    ctx.sqlite.exec("COMMIT;");

    return mapInvoice(
      {
        id: invoiceId,
        invoice_number: invoiceNumber,
        quote_id: quote.id,
        client_name: quote.client_name,
        client_phone: quote.client_phone,
        status: "unpaid",
        total_cents: Number(quote.total_cents),
        paid_cents: 0,
        due_date: dueDate,
        last_chased_at: null,
        chase_count: 0,
        created_at: createdAt,
      },
      [],
      now,
    );
  } catch (error) {
    if (error instanceof DomainError) throw error;
    try {
      ctx.sqlite.exec("ROLLBACK;");
    } catch {
      // transaction already rolled back
    }
    throw error;
  }
}

export function listInvoices(
  ctx: DatabaseContext,
  now: Date = new Date(),
): InvoiceDto[] {
  const invoiceRows = ctx.sqlite
    .prepare("SELECT * FROM invoices ORDER BY due_date ASC, created_at DESC")
    .all() as unknown as RawInvoiceRow[];

  const paymentRows = ctx.sqlite
    .prepare("SELECT * FROM invoice_payments ORDER BY created_at DESC")
    .all() as unknown as RawPaymentRow[];

  const paymentsByInvoice = new Map<string, InvoicePaymentDto[]>();
  for (const p of paymentRows) {
    const list = paymentsByInvoice.get(p.invoice_id) ?? [];
    list.push({
      id: p.id,
      invoiceId: p.invoice_id,
      amountCents: Number(p.amount_cents),
      method: p.method,
      reference: p.reference,
      createdAt: p.created_at,
    });
    paymentsByInvoice.set(p.invoice_id, list);
  }

  return invoiceRows.map((inv) =>
    mapInvoice(inv, paymentsByInvoice.get(inv.id) ?? [], now),
  );
}

export function recordInvoicePayment(
  ctx: DatabaseContext,
  invoiceId: string,
  input: RecordPaymentInput,
): { invoice: InvoiceDto; payment: InvoicePaymentDto } {
  const now = new Date();
  const createdAt = now.toISOString();

  ctx.sqlite.exec("BEGIN IMMEDIATE TRANSACTION;");
  try {
    const inv = ctx.sqlite
      .prepare("SELECT * FROM invoices WHERE id = ? LIMIT 1")
      .get(invoiceId) as unknown as RawInvoiceRow | undefined;

    if (!inv) {
      ctx.sqlite.exec("ROLLBACK;");
      throw new DomainError({
        status: 404,
        code: "INVOICE_NOT_FOUND",
        title: "Factura no encontrada",
        detail: `No existe la factura '${invoiceId}'.`,
      });
    }

    const totalCents = Number(inv.total_cents);
    const paidCents = Number(inv.paid_cents);
    const remainingCents = totalCents - paidCents;

    if (remainingCents <= 0) {
      ctx.sqlite.exec("ROLLBACK;");
      throw new DomainError({
        status: 422,
        code: "INVOICE_ALREADY_PAID",
        title: "Factura ya liquidada",
        detail: `La factura ${inv.invoice_number} ya está pagada al 100% y no admite abonos adicionales.`,
      });
    }

    if (input.amountCents > remainingCents) {
      ctx.sqlite.exec("ROLLBACK;");
      throw new DomainError({
        status: 422,
        code: "OVERPAYMENT_NOT_ALLOWED",
        title: "Abono excede saldo pendiente",
        detail: `El abono (${input.amountCents} centavos) supera el saldo pendiente (${remainingCents} centavos) de la factura ${inv.invoice_number}.`,
      });
    }

    const newPaidCents = paidCents + input.amountCents;
    const newStatus: InvoiceStatus =
      newPaidCents === totalCents ? "paid" : "partial";
    const paymentId = `pay-${randomUUID().slice(0, 12)}`;

    ctx.sqlite
      .prepare(
        `INSERT INTO invoice_payments (
          id, invoice_id, amount_cents, method, reference, created_at
        ) VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(
        paymentId,
        inv.id,
        input.amountCents,
        input.method,
        input.reference,
        createdAt,
      );

    ctx.sqlite
      .prepare("UPDATE invoices SET paid_cents = ?, status = ? WHERE id = ?")
      .run(newPaidCents, newStatus, inv.id);

    const paymentRows = ctx.sqlite
      .prepare(
        "SELECT * FROM invoice_payments WHERE invoice_id = ? ORDER BY created_at DESC",
      )
      .all(inv.id) as unknown as RawPaymentRow[];

    ctx.sqlite.exec("COMMIT;");

    const mappedPayments: InvoicePaymentDto[] = paymentRows.map((p) => ({
      id: p.id,
      invoiceId: p.invoice_id,
      amountCents: Number(p.amount_cents),
      method: p.method,
      reference: p.reference,
      createdAt: p.created_at,
    }));

    const payment: InvoicePaymentDto = {
      id: paymentId,
      invoiceId: inv.id,
      amountCents: input.amountCents,
      method: input.method,
      reference: input.reference,
      createdAt,
    };

    return {
      invoice: mapInvoice(
        {
          ...inv,
          paid_cents: newPaidCents,
          status: newStatus,
        },
        mappedPayments,
        now,
      ),
      payment,
    };
  } catch (error) {
    if (error instanceof DomainError) throw error;
    try {
      ctx.sqlite.exec("ROLLBACK;");
    } catch {
      // transaction already rolled back
    }
    throw error;
  }
}

export function chaseInvoice(
  ctx: DatabaseContext,
  invoiceId: string,
  now: Date = new Date(),
): { invoice: InvoiceDto; reminder: ChaserReminder } {
  const chasedAt = now.toISOString();

  ctx.sqlite.exec("BEGIN IMMEDIATE TRANSACTION;");
  try {
    const inv = ctx.sqlite
      .prepare("SELECT * FROM invoices WHERE id = ? LIMIT 1")
      .get(invoiceId) as unknown as RawInvoiceRow | undefined;

    if (!inv) {
      ctx.sqlite.exec("ROLLBACK;");
      throw new DomainError({
        status: 404,
        code: "INVOICE_NOT_FOUND",
        title: "Factura no encontrada",
        detail: `No existe la factura '${invoiceId}'.`,
      });
    }

    if (Number(inv.paid_cents) >= Number(inv.total_cents)) {
      ctx.sqlite.exec("ROLLBACK;");
      throw new DomainError({
        status: 409,
        code: "INVOICE_ALREADY_PAID",
        title: "Factura ya liquidada",
        detail: `La factura ${inv.invoice_number} ya está pagada y no requiere recordatorio de cobro.`,
      });
    }

    const nextChaseCount = Number(inv.chase_count) + 1;
    ctx.sqlite
      .prepare(
        "UPDATE invoices SET chase_count = ?, last_chased_at = ? WHERE id = ?",
      )
      .run(nextChaseCount, chasedAt, inv.id);

    const paymentRows = ctx.sqlite
      .prepare(
        "SELECT * FROM invoice_payments WHERE invoice_id = ? ORDER BY created_at DESC",
      )
      .all(inv.id) as unknown as RawPaymentRow[];

    ctx.sqlite.exec("COMMIT;");

    const mappedPayments: InvoicePaymentDto[] = paymentRows.map((p) => ({
      id: p.id,
      invoiceId: p.invoice_id,
      amountCents: Number(p.amount_cents),
      method: p.method,
      reference: p.reference,
      createdAt: p.created_at,
    }));

    const invoiceDto = mapInvoice(
      {
        ...inv,
        chase_count: nextChaseCount,
        last_chased_at: chasedAt,
      },
      mappedPayments,
      now,
    );

    const reminder = buildChaserReminder(
      {
        invoiceNumber: inv.invoice_number,
        clientName: inv.client_name,
        clientPhone: inv.client_phone,
        totalCents: Number(inv.total_cents),
        paidCents: Number(inv.paid_cents),
        dueDate: inv.due_date,
      },
      now,
    );

    return { invoice: invoiceDto, reminder };
  } catch (error) {
    if (error instanceof DomainError) throw error;
    try {
      ctx.sqlite.exec("ROLLBACK;");
    } catch {
      // transaction already rolled back
    }
    throw error;
  }
}

export function getAnalytics(
  ctx: DatabaseContext,
  now: Date = new Date(),
): AnalyticsDto {
  const quotesList = listQuotes(ctx);
  const invoicesList = listInvoices(ctx, now);

  const quotesByStatus: Record<QuoteStatus, number> = {
    draft: 0,
    sent: 0,
    viewed: 0,
    approved: 0,
    invoiced: 0,
    rejected: 0,
  };

  let pipelineQuotedCents = 0;
  for (const q of quotesList) {
    quotesByStatus[q.status] += 1;
    if (q.status !== "rejected") {
      pipelineQuotedCents += q.totalCents;
    }
  }

  const approvedQuotesCount = quotesByStatus.approved + quotesByStatus.invoiced;
  const totalQuotesCount = quotesList.length;
  const approvalRatePct =
    totalQuotesCount > 0
      ? Math.round((approvedQuotesCount / totalQuotesCount) * 1000) / 10
      : 0;

  let collectedCents = 0;
  let pendingCents = 0;
  let overdueCents = 0;
  let overdueInvoicesCount = 0;

  const revenueByBucket: AnalyticsDto["revenueByBucket"] = [];

  for (const inv of invoicesList) {
    collectedCents += inv.paidCents;
    pendingCents += inv.balanceCents;
    if (inv.status === "overdue" && inv.balanceCents > 0) {
      overdueCents += inv.balanceCents;
      overdueInvoicesCount += 1;
    }
    revenueByBucket.push({
      name: inv.invoiceNumber.replace("FAC-2026-", "#"),
      collectedCents: inv.paidCents,
      pendingCents: inv.balanceCents,
    });
  }

  return {
    pipelineQuotedCents,
    approvalRatePct,
    approvedQuotesCount,
    totalQuotesCount,
    collectedCents,
    pendingCents,
    overdueCents,
    invoicesCount: invoicesList.length,
    overdueInvoicesCount,
    revenueByBucket,
    quotesByStatus,
  };
}
