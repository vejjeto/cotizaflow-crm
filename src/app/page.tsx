import { CotizaFlowDashboard } from "@/components/cotizaflow-dashboard";
import {
  getAnalytics,
  listCatalog,
  listInvoices,
  listQuotes,
} from "@/core/workflow";
import { getSeededDbContext } from "@/db/ensure-ready";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const ctx = getSeededDbContext();
  return (
    <CotizaFlowDashboard
      initialCatalog={listCatalog(ctx)}
      initialQuotes={listQuotes(ctx)}
      initialInvoices={listInvoices(ctx)}
      initialAnalytics={getAnalytics(ctx)}
    />
  );
}
