import { ApproveQuoteInputSchema, approveQuote } from "@/core/workflow";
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
    const parsed = ApproveQuoteInputSchema.parse(raw);
    const ctx = getSeededDbContext();
    const quote = approveQuote(ctx, id, parsed);
    return jsonResponse({ quote }, { requestId });
  } catch (error) {
    return handleRouteError(error, requestId, `/api/quotes/${id}/approve`);
  }
}
