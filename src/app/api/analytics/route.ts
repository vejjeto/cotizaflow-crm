import { getAnalytics } from "@/core/workflow";
import { getSeededDbContext } from "@/db/ensure-ready";
import { handleRouteError } from "@/lib/api-errors";
import { getRequestId } from "@/lib/logger";
import { jsonResponse } from "@/lib/problem-details";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = getRequestId(request);
  try {
    const ctx = getSeededDbContext();
    const analytics = getAnalytics(ctx);
    return jsonResponse({ analytics }, { requestId });
  } catch (error) {
    return handleRouteError(error, requestId, "/api/analytics");
  }
}
