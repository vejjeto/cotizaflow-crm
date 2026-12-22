import { expect, test } from "@playwright/test";

test.describe("CotizaFlow CRM Smoke E2E", () => {
  test("renders /demo dashboard with KPIs and all 3 operational tabs", async ({
    page,
  }) => {
    await page.goto("/demo");
    await expect(
      page.getByRole("heading", { name: "CotizaFlow CRM" }),
    ).toBeVisible();
    await expect(page.getByText("Pipeline Cotizado")).toBeVisible();
    await expect(page.getByText("COT-2026-001")).toBeVisible();

    await page.getByRole("button", { name: /Facturas & Abonos/i }).click();
    await expect(page.getByText("FAC-2026-004")).toBeVisible();

    await page.getByRole("button", { name: /Cobrador Automático/i }).click();
    await expect(page.getByText("Cola de Cobranza Escalada")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Enviar Cobro WhatsApp/i }).first(),
    ).toBeVisible();
  });

  test("renders public client quote page /q/demo-quote-01 with signature canvas", async ({
    page,
  }) => {
    await page.goto("/q/demo-quote-01");
    await expect(page.getByText("COT-2026-001")).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Descargar PDF/i }),
    ).toBeVisible();
    await expect(page.getByLabel("Canvas de firma del cliente")).toBeVisible();
  });
});
