import {
  RecordPaymentInputSchema,
  recordInvoicePayment,
} from "@/core/workflow";
import { getSeededDbContext } from "@/db/ensure-ready";
import { handleRouteError, parseJsonBody } from "@/lib/api-errors";
import { getRequestId } from "@/lib/logger";
import { jsonResponse } from "@/lib/problem-details";

export const dynamic = "force-dynamic";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const requestId = getRequestId(request);
  try {
    const raw = await parseJsonBody(request);
    const parsed = RecordPaymentInputSchema.parse(raw);
    const ctx = getSeededDbContext();
    const result = recordInvoicePayment(ctx, id, parsed);
    return jsonResponse(result, { status: 201, requestId });
  } catch (error) {
    return handleRouteError(error, requestId, `/api/invoices/${id}/payments`);
  }
}
