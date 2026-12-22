import { getRequestId } from "@/lib/logger";
import { jsonResponse } from "@/lib/problem-details";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = getRequestId(request);
  return jsonResponse(
    {
      status: "ok",
      service: "cotizaflow-crm",
      version: "2.0.0",
      timestamp: new Date().toISOString(),
    },
    { requestId },
  );
}
