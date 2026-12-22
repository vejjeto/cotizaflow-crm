import {
  ConvertQuoteInputSchema,
  convertQuoteToInvoice,
} from "@/core/workflow";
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
    let rawBody: unknown = {};
    const contentLength = request.headers.get("content-length");
    if (contentLength !== "0") {
      try {
        const text = await request.text();
        if (text.trim().length > 0) {
          rawBody = JSON.parse(text);
        }
      } catch {
        rawBody = {};
      }
    }
    const parsed = ConvertQuoteInputSchema.parse(rawBody);
    const ctx = getSeededDbContext();
    const invoice = convertQuoteToInvoice(ctx, id, {
      dueInDays: parsed.dueInDays,
    });
    return jsonResponse({ invoice }, { status: 201, requestId });
  } catch (error) {
    return handleRouteError(error, requestId, `/api/quotes/${id}/convert`);
  }
}
