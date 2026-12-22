import { generateQuotePdfBuffer } from "@/core/pdf";
import { getQuoteByIdOrToken } from "@/core/workflow";
import { getSeededDbContext } from "@/db/ensure-ready";
import { handleRouteError } from "@/lib/api-errors";
import { getRequestId } from "@/lib/logger";
import { problemResponse } from "@/lib/problem-details";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const requestId = getRequestId(request);
  try {
    const ctx = getSeededDbContext();
    const quote = getQuoteByIdOrToken(ctx, id);
    if (!quote) {
      return problemResponse({
        status: 404,
        title: "Cotización no encontrada",
        detail: `No existe la cotización '${id}'.`,
        code: "QUOTE_NOT_FOUND",
        requestId,
        instance: `/api/quotes/${id}/pdf`,
      });
    }

    const pdfBytes = await generateQuotePdfBuffer(quote);
    return new Response(Buffer.from(pdfBytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="cotizacion-${quote.quoteNumber}.pdf"`,
        "Cache-Control": "no-store",
        "x-request-id": requestId,
      },
    });
  } catch (error) {
    return handleRouteError(error, requestId, `/api/quotes/${id}/pdf`);
  }
}
