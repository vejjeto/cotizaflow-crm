import { chaseInvoice } from "@/core/workflow";
import { getSeededDbContext } from "@/db/ensure-ready";
import { handleRouteError } from "@/lib/api-errors";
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
    const ctx = getSeededDbContext();
    const result = chaseInvoice(ctx, id);
    return jsonResponse(result, { requestId });
  } catch (error) {
    return handleRouteError(error, requestId, `/api/invoices/${id}/chase`);
  }
}
