import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const catalogItems = sqliteTable("catalog_items", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  unitPriceCents: integer("unit_price_cents").notNull(),
  unitLabel: text("unit_label").notNull(),
});

export const quotes = sqliteTable("quotes", {
  id: text("id").primaryKey(),
  quoteNumber: text("quote_number").notNull().unique(),
  publicToken: text("public_token").notNull().unique(),
  clientName: text("client_name").notNull(),
  clientEmail: text("client_email").notNull(),
  clientPhone: text("client_phone").notNull(),
  title: text("title").notNull(),
  status: text("status", {
    enum: ["draft", "sent", "viewed", "approved", "invoiced", "rejected"],
  })
    .notNull()
    .default("draft"),
  subtotalCents: integer("subtotal_cents").notNull(),
  discountBps: integer("discount_bps").notNull().default(0),
  taxBps: integer("tax_bps").notNull().default(1600),
  totalCents: integer("total_cents").notNull(),
  validUntil: text("valid_until").notNull(),
  viewedAt: text("viewed_at"),
  approvedAt: text("approved_at"),
  signerName: text("signer_name"),
  signatureDataUrl: text("signature_data_url"),
  createdAt: text("created_at").notNull(),
});

export const quoteItems = sqliteTable("quote_items", {
  id: text("id").primaryKey(),
  quoteId: text("quote_id")
    .notNull()
    .references(() => quotes.id, { onDelete: "cascade" }),
  description: text("description").notNull(),
  quantity: integer("quantity").notNull(),
  unitPriceCents: integer("unit_price_cents").notNull(),
  lineTotalCents: integer("line_total_cents").notNull(),
});

export const invoices = sqliteTable("invoices", {
  id: text("id").primaryKey(),
  invoiceNumber: text("invoice_number").notNull().unique(),
  quoteId: text("quote_id")
    .unique()
    .references(() => quotes.id),
  clientName: text("client_name").notNull(),
  clientPhone: text("client_phone").notNull(),
  status: text("status", {
    enum: ["unpaid", "partial", "paid", "overdue"],
  })
    .notNull()
    .default("unpaid"),
  totalCents: integer("total_cents").notNull(),
  paidCents: integer("paid_cents").notNull().default(0),
  dueDate: text("due_date").notNull(),
  lastChasedAt: text("last_chased_at"),
  chaseCount: integer("chase_count").notNull().default(0),
  createdAt: text("created_at").notNull(),
});

export const invoicePayments = sqliteTable("invoice_payments", {
  id: text("id").primaryKey(),
  invoiceId: text("invoice_id")
    .notNull()
    .references(() => invoices.id, { onDelete: "cascade" }),
  amountCents: integer("amount_cents").notNull(),
  method: text("method", {
    enum: ["transfer", "card", "cash"],
  }).notNull(),
  reference: text("reference").notNull(),
  createdAt: text("created_at").notNull(),
});

export type CatalogItemRow = typeof catalogItems.$inferSelect;
export type QuoteRow = typeof quotes.$inferSelect;
export type QuoteItemRow = typeof quoteItems.$inferSelect;
export type InvoiceRow = typeof invoices.$inferSelect;
export type InvoicePaymentRow = typeof invoicePayments.$inferSelect;
