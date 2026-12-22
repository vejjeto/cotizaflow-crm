import { getRequestId } from "@/lib/logger";
import { jsonResponse } from "@/lib/problem-details";

export const dynamic = "force-dynamic";

const OPENAPI_SPEC = {
  openapi: "3.1.0",
  info: {
    title: "CotizaFlow CRM API",
    version: "2.0.0",
    description:
      "Fast Quote Builder, 1-Click Client Canvas Signature & Approval, Atomic Quote-to-Invoice Conversion, Vector PDF Export & Automated Invoice Chaser.",
  },
  servers: [{ url: "/" }],
  paths: {
    "/api/health": {
      get: {
        summary: "Liveness probe",
        responses: { "200": { description: "OK" } },
      },
    },
    "/api/ready": {
      get: {
        summary: "Readiness probe (SQLite WAL check)",
        responses: {
          "200": { description: "Ready" },
          "503": { description: "Database unavailable (RFC 7807)" },
        },
      },
    },
    "/api/metrics": {
      get: {
        summary: "Prometheus metrics exposition",
        responses: { "200": { description: "text/plain Prometheus gauges" } },
      },
    },
    "/api/catalog": {
      get: {
        summary: "List reusable service catalog items",
        responses: { "200": { description: "Catalog items array" } },
      },
    },
    "/api/quotes": {
      get: {
        summary: "List all quotes with line items",
        responses: { "200": { description: "Quotes list" } },
      },
      post: {
        summary: "Create a new quote with exact integer-cent math",
        responses: {
          "201": { description: "Created quote" },
          "400": { description: "Validation error (RFC 7807)" },
        },
      },
    },
    "/api/quotes/{token}": {
      get: {
        summary:
          "Fetch public quote by token/id and record first view timestamp",
        parameters: [
          {
            name: "token",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": { description: "Quote details" },
          "404": { description: "Quote not found (RFC 7807)" },
        },
      },
    },
    "/api/quotes/{token}/approve": {
      post: {
        summary: "Approve quote with client name and canvas signature Data URL",
        parameters: [
          {
            name: "token",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": { description: "Approved quote" },
          "409": { description: "Already approved or rejected (RFC 7807)" },
        },
      },
    },
    "/api/quotes/{id}/convert": {
      post: {
        summary:
          "Atomically convert an approved quote into an invoice (1-to-1 idempotent)",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "201": { description: "Created invoice" },
          "409": { description: "Not approved or already invoiced (RFC 7807)" },
        },
      },
    },
    "/api/quotes/{id}/pdf": {
      get: {
        summary: "Download vector PDF document for a quote",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": { description: "application/pdf binary" },
          "404": { description: "Quote not found" },
        },
      },
    },
    "/api/invoices": {
      get: {
        summary:
          "List invoices with payments and computed chaser escalation metadata",
        responses: { "200": { description: "Invoices list" } },
      },
    },
    "/api/invoices/{id}/payments": {
      post: {
        summary:
          "Record partial or full payment against an invoice (rejects overpayment with 422)",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "201": { description: "Updated invoice and payment record" },
          "422": { description: "Overpayment or already paid (RFC 7807)" },
        },
      },
    },
    "/api/invoices/{id}/chase": {
      post: {
        summary:
          "Log payment reminder and return ready WhatsApp wa.me URL & email template",
        parameters: [
          {
            name: "id",
            in: "path",
            required: true,
            schema: { type: "string" },
          },
        ],
        responses: {
          "200": { description: "Updated invoice and generated reminder" },
          "409": { description: "Invoice already paid" },
        },
      },
    },
    "/api/analytics": {
      get: {
        summary:
          "Pipeline value, approval rate, collected vs overdue cents and chart series",
        responses: { "200": { description: "Analytics snapshot" } },
      },
    },
  },
} as const;

export async function GET(request: Request) {
  const requestId = getRequestId(request);
  return jsonResponse(OPENAPI_SPEC, { requestId });
}
