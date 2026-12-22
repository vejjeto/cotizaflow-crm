import { GET as getAnalyticsRoute } from "@/app/api/analytics/route";
import { GET as getDocsRoute } from "@/app/api/docs/route";
import { GET as getHealthRoute } from "@/app/api/health/route";
import { GET as getMetricsRoute } from "@/app/api/metrics/route";
import { GET as getOpenApiRoute } from "@/app/api/openapi.json/route";
import { GET as getQuoteRoute } from "@/app/api/quotes/[id]/route";
import { GET as getReadyRoute } from "@/app/api/ready/route";
import { describe, expect, it } from "vitest";

describe("Observability, OpenAPI, and RFC 7807 error contracts", () => {
  it("exposes healthy /api/health and /api/ready probes with x-request-id", async () => {
    const healthRes = await getHealthRoute(
      new Request("http://localhost:3013/api/health", {
        headers: { "x-request-id": "req-health-1" },
      }),
    );
    expect(healthRes.status).toBe(200);
    expect(healthRes.headers.get("x-request-id")).toBe("req-health-1");
    const healthBody = (await healthRes.json()) as {
      status: string;
      service: string;
    };
    expect(healthBody.status).toBe("ok");
    expect(healthBody.service).toBe("cotizaflow-crm");

    const readyRes = await getReadyRoute(
      new Request("http://localhost:3013/api/ready"),
    );
    expect(readyRes.status).toBe(200);
    const readyBody = (await readyRes.json()) as { status: string; db: string };
    expect(readyBody.status).toBe("ready");
    expect(readyBody.db).toBe("ok");
  });

  it("exposes required Prometheus gauges on /api/metrics", async () => {
    const metricsRes = await getMetricsRoute(
      new Request("http://localhost:3013/api/metrics"),
    );
    expect(metricsRes.status).toBe(200);
    expect(metricsRes.headers.get("content-type")).toContain("text/plain");
    const text = await metricsRes.text();
    expect(text).toContain("cotizaflow_db_ready 1");
    expect(text).toMatch(/cotizaflow_quotes_total \d+/);
    expect(text).toMatch(/cotizaflow_invoices_total \d+/);
    expect(text).toMatch(/cotizaflow_overdue_cents \d+/);
  });

  it("serves OpenAPI 3.1 spec, HTML docs, analytics, and RFC 7807 404 problems", async () => {
    const specRes = await getOpenApiRoute(
      new Request("http://localhost:3013/api/openapi.json"),
    );
    expect(specRes.status).toBe(200);
    const spec = (await specRes.json()) as {
      openapi: string;
      paths: Record<string, unknown>;
    };
    expect(spec.openapi).toBe("3.1.0");
    expect(spec.paths["/api/quotes/{id}/convert"]).toBeDefined();

    const docsRes = await getDocsRoute(
      new Request("http://localhost:3013/api/docs"),
    );
    expect(docsRes.status).toBe(200);
    expect(docsRes.headers.get("content-type")).toContain("text/html");

    const analyticsRes = await getAnalyticsRoute(
      new Request("http://localhost:3013/api/analytics"),
    );
    expect(analyticsRes.status).toBe(200);
    const analyticsBody = (await analyticsRes.json()) as {
      analytics: { pipelineQuotedCents: number; overdueCents: number };
    };
    expect(analyticsBody.analytics.pipelineQuotedCents).toBeGreaterThan(0);
    expect(analyticsBody.analytics.overdueCents).toBeGreaterThan(0);

    const missingRes = await getQuoteRoute(
      new Request("http://localhost:3013/api/quotes/does-not-exist"),
      { params: Promise.resolve({ id: "does-not-exist" }) },
    );
    expect(missingRes.status).toBe(404);
    expect(missingRes.headers.get("content-type")).toContain(
      "application/problem+json",
    );
    const problem = (await missingRes.json()) as {
      status: number;
      code: string;
    };
    expect(problem.status).toBe(404);
    expect(problem.code).toBe("QUOTE_NOT_FOUND");
  });
});
