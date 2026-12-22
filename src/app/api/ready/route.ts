import { getSeededDbContext } from "@/db/ensure-ready";
import { getRequestId } from "@/lib/logger";
import { jsonResponse, problemResponse } from "@/lib/problem-details";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = getRequestId(request);
  try {
    const ctx = getSeededDbContext();
    const row = ctx.sqlite.prepare("SELECT 1 AS ok").get() as
      | { ok: number }
      | undefined;
    if (!row || Number(row.ok) !== 1) {
      throw new Error("SQLite readiness probe failed");
    }
    return jsonResponse(
      {
        status: "ready",
        service: "cotizaflow-crm",
        db: "ok",
        timestamp: new Date().toISOString(),
      },
      { requestId },
    );
  } catch (error) {
    return problemResponse({
      status: 503,
      title: "Servicio no disponible",
      detail:
        error instanceof Error
          ? error.message
          : "Base de datos SQLite no disponible",
      code: "DB_UNAVAILABLE",
      requestId,
      instance: "/api/ready",
    });
  }
}
