import { getAnalytics } from "@/core/workflow";
import { getSeededDbContext } from "@/db/ensure-ready";
import { getRequestId } from "@/lib/logger";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = getRequestId(request);
  let dbReady = 0;
  let quotesTotal = 0;
  let invoicesTotal = 0;
  let overdueCents = 0;

  try {
    const ctx = getSeededDbContext();
    const analytics = getAnalytics(ctx);
    dbReady = 1;
    quotesTotal = analytics.totalQuotesCount;
    invoicesTotal = analytics.invoicesCount;
    overdueCents = analytics.overdueCents;
  } catch {
    dbReady = 0;
  }

  const lines = [
    "# HELP cotizaflow_db_ready Whether SQLite database is ready (1 = ready, 0 = unavailable)",
    "# TYPE cotizaflow_db_ready gauge",
    `cotizaflow_db_ready ${dbReady}`,
    "# HELP cotizaflow_quotes_total Total number of quotes stored in CotizaFlow CRM",
    "# TYPE cotizaflow_quotes_total gauge",
    `cotizaflow_quotes_total ${quotesTotal}`,
    "# HELP cotizaflow_invoices_total Total number of invoices stored in CotizaFlow CRM",
    "# TYPE cotizaflow_invoices_total gauge",
    `cotizaflow_invoices_total ${invoicesTotal}`,
    "# HELP cotizaflow_overdue_cents Total overdue receivable balance in integer cents",
    "# TYPE cotizaflow_overdue_cents gauge",
    `cotizaflow_overdue_cents ${overdueCents}`,
    "",
  ].join("\n");

  return new Response(lines, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; version=0.0.4; charset=utf-8",
      "Cache-Control": "no-store",
      "x-request-id": requestId,
    },
  });
}
