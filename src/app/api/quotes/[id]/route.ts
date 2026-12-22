import { getQuoteByTokenAndMarkViewed } from "@/core/workflow";
import { getSeededDbContext } from "@/db/ensure-ready";
import { handleRouteError } from "@/lib/api-errors";
import { getRequestId } from "@/lib/logger";
import { jsonResponse, problemResponse } from "@/lib/problem-details";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const requestId = getRequestId(request);
  try {
    const ctx = getSeededDbContext();
    const quote = getQuoteByTokenAndMarkViewed(ctx, id);
    if (!quote) {
      return problemResponse({
        status: 404,
        title: "Cotización no encontrada",
        detail: `No existe ninguna cotización para '${id}'.`,
        code: "QUOTE_NOT_FOUND",
        requestId,
        instance: `/api/quotes/${id}`,
      });
    }
    return jsonResponse({ quote }, { requestId });
  } catch (error) {
    return handleRouteError(error, requestId, `/api/quotes/${id}`);
  }
}
