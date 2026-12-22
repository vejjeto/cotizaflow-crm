import {
  Document,
  type DocumentProps,
  Page,
  StyleSheet,
  Text,
  View,
  renderToBuffer,
} from "@react-pdf/renderer";
import React from "react";
import { applyBpsCents, formatCents } from "./money";
import type { QuoteDto } from "./workflow";

const styles = StyleSheet.create({
  page: {
    padding: 32,
    fontSize: 10,
    fontFamily: "Helvetica",
    color: "#18181b",
  },
  header: {
    marginBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#d4d4d8",
    paddingBottom: 12,
  },
  brand: {
    fontSize: 16,
    fontWeight: 700,
    color: "#312e81",
    marginBottom: 4,
  },
  title: {
    fontSize: 12,
    fontWeight: 700,
    marginBottom: 4,
  },
  meta: {
    fontSize: 9,
    color: "#52525b",
    marginBottom: 2,
  },
  tableHeader: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#a1a1aa",
    paddingBottom: 5,
    marginBottom: 5,
    fontWeight: 700,
  },
  row: {
    flexDirection: "row",
    paddingVertical: 5,
    borderBottomWidth: 0.5,
    borderBottomColor: "#e4e4e7",
  },
  colDesc: { flex: 3.4 },
  colQty: { flex: 0.8, textAlign: "right" },
  colUnit: { flex: 1.3, textAlign: "right" },
  colTotal: { flex: 1.4, textAlign: "right" },
  totals: {
    marginTop: 16,
    alignItems: "flex-end",
  },
  totalLine: {
    flexDirection: "row",
    width: 220,
    justifyContent: "space-between",
    marginBottom: 3,
  },
  grandTotal: {
    flexDirection: "row",
    width: 220,
    justifyContent: "space-between",
    marginTop: 5,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: "#18181b",
    fontSize: 12,
    fontWeight: 700,
  },
  approvalBox: {
    marginTop: 18,
    padding: 10,
    borderWidth: 1,
    borderColor: "#10b981",
    backgroundColor: "#ecfdf5",
  },
  footer: {
    marginTop: 24,
    fontSize: 8,
    color: "#71717a",
  },
});

function sanitizePdfText(text: string): string {
  return text.replace(/[^\x20-\x7E]/g, "?").replace(/[()\\]/g, "\\$&");
}

export function buildMinimalQuotePdf(quote: QuoteDto): Uint8Array {
  const discountCents = applyBpsCents(quote.subtotalCents, quote.discountBps);
  const taxableCents = quote.subtotalCents - discountCents;
  const taxCents = applyBpsCents(taxableCents, quote.taxBps);

  const lines: string[] = [
    `CotizaFlow CRM - Cotizacion ${quote.quoteNumber}`,
    `Proyecto: ${quote.title}`,
    `Cliente: ${quote.clientName} (${quote.clientEmail})`,
    `Estado: ${quote.status.toUpperCase()} | Vigencia: ${quote.validUntil}`,
    "------------------------------------------------------------",
    ...quote.items.map(
      (i) =>
        `${i.quantity}x ${i.description} @ ${formatCents(i.unitPriceCents)} = ${formatCents(i.lineTotalCents)}`,
    ),
    "------------------------------------------------------------",
    `Subtotal:  ${formatCents(quote.subtotalCents)}`,
    `Descuento: -${formatCents(discountCents)}`,
    `Impuesto:  ${formatCents(taxCents)}`,
    `TOTAL:     ${formatCents(quote.totalCents)}`,
    ...(quote.signerName
      ? [`Firmado por: ${quote.signerName} (${quote.approvedAt ?? ""})`]
      : []),
  ];

  const textOps = lines
    .map((line, idx) => {
      const y = 760 - idx * 15;
      return `BT /F1 10 Tf 40 ${y} Td (${sanitizePdfText(line)}) Tj ET`;
    })
    .join("\n");

  const streamBytes = Buffer.byteLength(textOps, "utf8");
  const objects = [
    "1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n",
    "2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n",
    "3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n",
    `4 0 obj << /Length ${streamBytes} >>\nstream\n${textOps}\nendstream\nendobj\n`,
    "5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n",
  ];

  let pdf = "%PDF-1.4\n";
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, "utf8"));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, "utf8");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  return new Uint8Array(Buffer.from(pdf, "utf8"));
}

function buildQuoteDocumentElement(
  quote: QuoteDto,
): React.ReactElement<DocumentProps> {
  const discountCents = applyBpsCents(quote.subtotalCents, quote.discountBps);
  const taxableCents = quote.subtotalCents - discountCents;
  const taxCents = applyBpsCents(taxableCents, quote.taxBps);
  const discountPct = (quote.discountBps / 100).toFixed(
    quote.discountBps % 100 === 0 ? 0 : 2,
  );
  const taxPct = (quote.taxBps / 100).toFixed(quote.taxBps % 100 === 0 ? 0 : 2);

  return React.createElement(
    Document,
    { title: `Cotización ${quote.quoteNumber}` },
    React.createElement(
      Page,
      { size: "A4", style: styles.page },
      React.createElement(
        View,
        { style: styles.header },
        React.createElement(
          Text,
          { style: styles.brand },
          `CotizaFlow CRM · ${quote.quoteNumber}`,
        ),
        React.createElement(Text, { style: styles.title }, quote.title),
        React.createElement(
          Text,
          { style: styles.meta },
          `Cliente: ${quote.clientName} · ${quote.clientEmail} · ${quote.clientPhone}`,
        ),
        React.createElement(
          Text,
          { style: styles.meta },
          `Estado: ${quote.status.toUpperCase()} · Vigente hasta: ${quote.validUntil}`,
        ),
      ),
      React.createElement(
        View,
        { style: styles.tableHeader },
        React.createElement(Text, { style: styles.colDesc }, "Concepto"),
        React.createElement(Text, { style: styles.colQty }, "Cant."),
        React.createElement(Text, { style: styles.colUnit }, "Unitario"),
        React.createElement(Text, { style: styles.colTotal }, "Importe"),
      ),
      ...quote.items.map((item) =>
        React.createElement(
          View,
          { key: item.id, style: styles.row },
          React.createElement(
            Text,
            { style: styles.colDesc },
            item.description,
          ),
          React.createElement(
            Text,
            { style: styles.colQty },
            String(item.quantity),
          ),
          React.createElement(
            Text,
            { style: styles.colUnit },
            formatCents(item.unitPriceCents),
          ),
          React.createElement(
            Text,
            { style: styles.colTotal },
            formatCents(item.lineTotalCents),
          ),
        ),
      ),
      React.createElement(
        View,
        { style: styles.totals },
        React.createElement(
          View,
          { style: styles.totalLine },
          React.createElement(Text, null, "Subtotal"),
          React.createElement(Text, null, formatCents(quote.subtotalCents)),
        ),
        quote.discountBps > 0
          ? React.createElement(
              View,
              { style: styles.totalLine },
              React.createElement(Text, null, `Descuento (${discountPct}%)`),
              React.createElement(Text, null, `-${formatCents(discountCents)}`),
            )
          : null,
        React.createElement(
          View,
          { style: styles.totalLine },
          React.createElement(Text, null, `Impuesto (${taxPct}%)`),
          React.createElement(Text, null, formatCents(taxCents)),
        ),
        React.createElement(
          View,
          { style: styles.grandTotal },
          React.createElement(Text, null, "TOTAL"),
          React.createElement(Text, null, formatCents(quote.totalCents)),
        ),
      ),
      quote.signerName
        ? React.createElement(
            View,
            { style: styles.approvalBox },
            React.createElement(
              Text,
              { style: { fontWeight: 700, marginBottom: 2 } },
              "Cotización Aprobada y Firmada Electrónicamente",
            ),
            React.createElement(
              Text,
              { style: styles.meta },
              `Firmante: ${quote.signerName} · Fecha: ${quote.approvedAt ?? ""}`,
            ),
          )
        : null,
      React.createElement(
        Text,
        { style: styles.footer },
        "Documento vectorial generado con aritmética exacta en centavos enteros · CotizaFlow CRM",
      ),
    ),
  );
}

export async function generateQuotePdfBuffer(
  quote: QuoteDto,
): Promise<Uint8Array> {
  try {
    const buffer = await renderToBuffer(buildQuoteDocumentElement(quote));
    const bytes = new Uint8Array(buffer);
    if (
      bytes.length > 8 &&
      Buffer.from(bytes.subarray(0, 5)).toString("ascii") === "%PDF-"
    ) {
      return bytes;
    }
    return buildMinimalQuotePdf(quote);
  } catch {
    return buildMinimalQuotePdf(quote);
  }
}
