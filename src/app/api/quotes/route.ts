import {
  CreateQuoteInputSchema,
  createQuote,
  listQuotes,
} from "@/core/workflow";
import { getSeededDbContext } from "@/db/ensure-ready";
import { handleRouteError, parseJsonBody } from "@/lib/api-errors";
import { getRequestId } from "@/lib/logger";
import { jsonResponse } from "@/lib/problem-details";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = getRequestId(request);
  try {
    const ctx = getSeededDbContext();
    const quotes = listQuotes(ctx);
    return jsonResponse({ quotes }, { requestId });
  } catch (error) {
    return handleRouteError(error, requestId, "/api/quotes");
  }
}

export async function POST(request: Request) {
  const requestId = getRequestId(request);
  try {
    const raw = await parseJsonBody(request);
    const parsed = CreateQuoteInputSchema.parse(raw);
    const ctx = getSeededDbContext();
    const quote = createQuote(ctx, parsed);
    return jsonResponse({ quote }, { status: 201, requestId });
  } catch (error) {
    return handleRouteError(error, requestId, "/api/quotes");
  }
}
