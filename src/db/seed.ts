import { calculateLineTotalCents, calculateQuoteTotals } from "../core/money";
import { type DatabaseContext, getDbContext } from "./index";

function isoDaysFromNow(offsetDays: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString();
}

function dateOnlyFromNow(offsetDays: number): string {
  return isoDaysFromNow(offsetDays).slice(0, 10);
}

const DEMO_SIGNATURE_SVG = `data:image/svg+xml;base64,${Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="72" viewBox="0 0 240 72"><path d="M18 52 C42 18, 66 56, 94 30 C114 14, 134 52, 168 34 C186 24, 206 42, 224 28" fill="none" stroke="#18181b" stroke-width="3" stroke-linecap="round"/></svg>',
).toString("base64")}`;

export function seedDatabase(ctx: DatabaseContext): {
  seeded: boolean;
  catalogCount: number;
  quotesCount: number;
  invoicesCount: number;
} {
  const existingCatalog = ctx.sqlite
    .prepare("SELECT COUNT(*) AS cnt FROM catalog_items")
    .get() as { cnt: number };
  const existingQuotes = ctx.sqlite
    .prepare("SELECT COUNT(*) AS cnt FROM quotes")
    .get() as { cnt: number };
  const existingInvoices = ctx.sqlite
    .prepare("SELECT COUNT(*) AS cnt FROM invoices")
    .get() as { cnt: number };

  if (existingCatalog.cnt > 0 && existingQuotes.cnt > 0) {
    return {
      seeded: false,
      catalogCount: Number(existingCatalog.cnt),
      quotesCount: Number(existingQuotes.cnt),
      invoicesCount: Number(existingInvoices.cnt),
    };
  }

  ctx.sqlite.exec("BEGIN IMMEDIATE TRANSACTION;");
  try {
    const insertCatalog = ctx.sqlite.prepare(
      `INSERT OR IGNORE INTO catalog_items (id, name, description, unit_price_cents, unit_label)
       VALUES (?, ?, ?, ?, ?)`,
    );

    const catalogSeed = [
      [
        "cat-diagnostico",
        "Diagnóstico Escáner OBD-II + Inspección 30 Puntos",
        "Escaneo computarizado completo, revisión de frenos, suspensión y reporte fotográfico",
        95000,
        "servicio",
      ],
      [
        "cat-afinacion",
        "Afinación Mayor + Cambio de Aceite Sintético",
        "Cambio de aceite 5W-30 sintético, bujías iridio, filtros de aire/aceite y lavado de inyectores",
        285000,
        "servicio",
      ],
      [
        "cat-electricidad",
        "Instalación de Tablero Eléctrico Trifásico",
        "Suministro e instalación de centro de carga, pastillas termomagnéticas y pruebas de tierra",
        420000,
        "proyecto",
      ],
      [
        "cat-landing",
        "Diseño y Desarrollo Landing Page Comercial",
        "Diseño responsive, formulario de leads, integración WhatsApp y optimización SEO inicial",
        650000,
        "paquete",
      ],
      [
        "cat-impermeabilizacion",
        "Impermeabilización Acrílica Elastomerica (5 años)",
        "Limpieza de losa, sellado de grietas y aplicación a doble mano con malla de refuerzo",
        18500,
        "m²",
      ],
      [
        "cat-mantenimiento-mensual",
        "Póliza Mensual de Soporte & Mantenimiento",
        "Atención prioritaria <4h, respaldo semanal, monitoreo preventivo y 8 horas de ajustes",
        320000,
        "mes",
      ],
    ] as const;

    for (const row of catalogSeed) {
      insertCatalog.run(...row);
    }

    const insertQuote = ctx.sqlite.prepare(
      `INSERT OR IGNORE INTO quotes (
        id, quote_number, public_token, client_name, client_email, client_phone,
        title, status, subtotal_cents, discount_bps, tax_bps, total_cents,
        valid_until, viewed_at, approved_at, signer_name, signature_data_url, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    const insertQuoteItem = ctx.sqlite.prepare(
      `INSERT OR IGNORE INTO quote_items (
        id, quote_id, description, quantity, unit_price_cents, line_total_cents
      ) VALUES (?, ?, ?, ?, ?, ?)`,
    );

    const quotesSeed: Array<{
      id: string;
      quoteNumber: string;
      publicToken: string;
      clientName: string;
      clientEmail: string;
      clientPhone: string;
      title: string;
      status: "draft" | "sent" | "viewed" | "approved" | "invoiced";
      discountBps: number;
      taxBps: number;
      validUntil: string;
      viewedAt: string | null;
      approvedAt: string | null;
      signerName: string | null;
      signatureDataUrl: string | null;
      createdAt: string;
      items: Array<{
        id: string;
        description: string;
        quantity: number;
        unitPriceCents: number;
      }>;
    }> = [
      {
        id: "qt-demo-01",
        quoteNumber: "COT-2026-001",
        publicToken: "demo-quote-01",
        clientName: "Taller Automotriz El Rayo S.A.",
        clientEmail: "compras@tallerelrayo.mx",
        clientPhone: "+5215512345678",
        title: "Afinación Mayor Flotilla 3 Unidades + Diagnóstico",
        status: "sent",
        discountBps: 500,
        taxBps: 1600,
        validUntil: dateOnlyFromNow(14),
        viewedAt: null,
        approvedAt: null,
        signerName: null,
        signatureDataUrl: null,
        createdAt: isoDaysFromNow(-2),
        items: [
          {
            id: "qi-01-1",
            description: "Afinación Mayor + Cambio de Aceite Sintético",
            quantity: 3,
            unitPriceCents: 285000,
          },
          {
            id: "qi-01-2",
            description: "Diagnóstico Escáner OBD-II + Inspección 30 Puntos",
            quantity: 3,
            unitPriceCents: 95000,
          },
        ],
      },
      {
        id: "qt-demo-02",
        quoteNumber: "COT-2026-002",
        publicToken: "demo-quote-02",
        clientName: "Constructora del Valle Norte",
        clientEmail: "obra@vallenorte.mx",
        clientPhone: "+5215598765432",
        title: "Impermeabilización Nave Bodega B (120 m²)",
        status: "viewed",
        discountBps: 0,
        taxBps: 1600,
        validUntil: dateOnlyFromNow(10),
        viewedAt: isoDaysFromNow(-1),
        approvedAt: null,
        signerName: null,
        signatureDataUrl: null,
        createdAt: isoDaysFromNow(-4),
        items: [
          {
            id: "qi-02-1",
            description: "Impermeabilización Acrílica Elastomerica (5 años)",
            quantity: 120,
            unitPriceCents: 18500,
          },
        ],
      },
      {
        id: "qt-demo-03",
        quoteNumber: "COT-2026-003",
        publicToken: "demo-quote-03",
        clientName: "Clínica Dental Sonrisa Clara",
        clientEmail: "direccion@sonrisaclara.mx",
        clientPhone: "+5215544332211",
        title: "Landing Page + Póliza de Mantenimiento Trimestral",
        status: "approved",
        discountBps: 1000,
        taxBps: 1600,
        validUntil: dateOnlyFromNow(7),
        viewedAt: isoDaysFromNow(-3),
        approvedAt: isoDaysFromNow(-1),
        signerName: "Dra. Mariana Paredes",
        signatureDataUrl: DEMO_SIGNATURE_SVG,
        createdAt: isoDaysFromNow(-5),
        items: [
          {
            id: "qi-03-1",
            description: "Diseño y Desarrollo Landing Page Comercial",
            quantity: 1,
            unitPriceCents: 650000,
          },
          {
            id: "qi-03-2",
            description: "Póliza Mensual de Soporte & Mantenimiento",
            quantity: 3,
            unitPriceCents: 320000,
          },
        ],
      },
      {
        id: "qt-demo-04",
        quoteNumber: "COT-2026-004",
        publicToken: "demo-quote-04",
        clientName: "Restaurante Brasa & Humo",
        clientEmail: "admin@brasayhumo.mx",
        clientPhone: "+5215533221100",
        title: "Actualización Tablero Eléctrico Cocina Industrial",
        status: "invoiced",
        discountBps: 0,
        taxBps: 1600,
        validUntil: dateOnlyFromNow(-5),
        viewedAt: isoDaysFromNow(-18),
        approvedAt: isoDaysFromNow(-17),
        signerName: "Carlos Méndez",
        signatureDataUrl: DEMO_SIGNATURE_SVG,
        createdAt: isoDaysFromNow(-20),
        items: [
          {
            id: "qi-04-1",
            description: "Instalación de Tablero Eléctrico Trifásico",
            quantity: 2,
            unitPriceCents: 420000,
          },
        ],
      },
      {
        id: "qt-demo-05",
        quoteNumber: "COT-2026-005",
        publicToken: "demo-quote-05",
        clientName: "Estudio Arquitectura Kora",
        clientEmail: "hola@estudiokora.mx",
        clientPhone: "+5215566778899",
        title: "Rediseño Web Corporativo + Soporte Anual",
        status: "invoiced",
        discountBps: 500,
        taxBps: 1600,
        validUntil: dateOnlyFromNow(-10),
        viewedAt: isoDaysFromNow(-24),
        approvedAt: isoDaysFromNow(-22),
        signerName: "Arq. Sofía Beltrán",
        signatureDataUrl: DEMO_SIGNATURE_SVG,
        createdAt: isoDaysFromNow(-25),
        items: [
          {
            id: "qi-05-1",
            description: "Diseño y Desarrollo Landing Page Comercial",
            quantity: 2,
            unitPriceCents: 650000,
          },
        ],
      },
      {
        id: "qt-demo-06",
        quoteNumber: "COT-2026-006",
        publicToken: "demo-quote-06",
        clientName: "Logística Rápida del Centro",
        clientEmail: "flota@logisticacentro.mx",
        clientPhone: "+5215588990011",
        title: "Diagnóstico Preventivo 5 Camionetas Reparto",
        status: "draft",
        discountBps: 0,
        taxBps: 1600,
        validUntil: dateOnlyFromNow(20),
        viewedAt: null,
        approvedAt: null,
        signerName: null,
        signatureDataUrl: null,
        createdAt: isoDaysFromNow(0),
        items: [
          {
            id: "qi-06-1",
            description: "Diagnóstico Escáner OBD-II + Inspección 30 Puntos",
            quantity: 5,
            unitPriceCents: 95000,
          },
        ],
      },
    ];

    const quoteTotalsById = new Map<string, number>();

    for (const q of quotesSeed) {
      const totals = calculateQuoteTotals(q.items, q.discountBps, q.taxBps);
      quoteTotalsById.set(q.id, totals.totalCents);
      insertQuote.run(
        q.id,
        q.quoteNumber,
        q.publicToken,
        q.clientName,
        q.clientEmail,
        q.clientPhone,
        q.title,
        q.status,
        totals.subtotalCents,
        q.discountBps,
        q.taxBps,
        totals.totalCents,
        q.validUntil,
        q.viewedAt,
        q.approvedAt,
        q.signerName,
        q.signatureDataUrl,
        q.createdAt,
      );
      for (const item of q.items) {
        insertQuoteItem.run(
          item.id,
          q.id,
          item.description,
          item.quantity,
          item.unitPriceCents,
          calculateLineTotalCents(item.quantity, item.unitPriceCents),
        );
      }
    }

    const insertInvoice = ctx.sqlite.prepare(
      `INSERT OR IGNORE INTO invoices (
        id, invoice_number, quote_id, client_name, client_phone, status,
        total_cents, paid_cents, due_date, last_chased_at, chase_count, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    );

    const insertPayment = ctx.sqlite.prepare(
      `INSERT OR IGNORE INTO invoice_payments (
        id, invoice_id, amount_cents, method, reference, created_at
      ) VALUES (?, ?, ?, ?, ?, ?)`,
    );

    const inv1Total = quoteTotalsById.get("qt-demo-04") ?? 974400;
    const inv2Total = quoteTotalsById.get("qt-demo-05") ?? 1432600;

    // 5 realistic invoices: 2 paid, 1 partial, 2 overdue (4 days and 12 days)
    const invoicesSeed = [
      {
        id: "inv-demo-01",
        invoiceNumber: "FAC-2026-001",
        quoteId: "qt-demo-04",
        clientName: "Restaurante Brasa & Humo",
        clientPhone: "+5215533221100",
        status: "paid",
        totalCents: inv1Total,
        paidCents: inv1Total,
        dueDate: dateOnlyFromNow(-10),
        lastChasedAt: null,
        chaseCount: 0,
        createdAt: isoDaysFromNow(-16),
      },
      {
        id: "inv-demo-02",
        invoiceNumber: "FAC-2026-002",
        quoteId: "qt-demo-05",
        clientName: "Estudio Arquitectura Kora",
        clientPhone: "+5215566778899",
        status: "paid",
        totalCents: inv2Total,
        paidCents: inv2Total,
        dueDate: dateOnlyFromNow(-12),
        lastChasedAt: null,
        chaseCount: 0,
        createdAt: isoDaysFromNow(-21),
      },
      {
        id: "inv-demo-03",
        invoiceNumber: "FAC-2026-003",
        quoteId: null,
        clientName: "Inmobiliaria Cumbres Sur",
        clientPhone: "+5215577889900",
        status: "partial",
        totalCents: 1240000,
        paidCents: 620000,
        dueDate: dateOnlyFromNow(3),
        lastChasedAt: null,
        chaseCount: 0,
        createdAt: isoDaysFromNow(-7),
      },
      {
        id: "inv-demo-04",
        invoiceNumber: "FAC-2026-004",
        quoteId: null,
        clientName: "Ferretería Industrial Azteca",
        clientPhone: "+5215522113344",
        status: "overdue",
        totalCents: 895000,
        paidCents: 0,
        dueDate: dateOnlyFromNow(-4),
        lastChasedAt: isoDaysFromNow(-2),
        chaseCount: 1,
        createdAt: isoDaysFromNow(-19),
      },
      {
        id: "inv-demo-05",
        invoiceNumber: "FAC-2026-005",
        quoteId: null,
        clientName: "Transportes del Bajío S.A.",
        clientPhone: "+5215599001122",
        status: "overdue",
        totalCents: 1680000,
        paidCents: 480000,
        dueDate: dateOnlyFromNow(-12),
        lastChasedAt: isoDaysFromNow(-5),
        chaseCount: 2,
        createdAt: isoDaysFromNow(-27),
      },
    ];

    for (const inv of invoicesSeed) {
      insertInvoice.run(
        inv.id,
        inv.invoiceNumber,
        inv.quoteId,
        inv.clientName,
        inv.clientPhone,
        inv.status,
        inv.totalCents,
        inv.paidCents,
        inv.dueDate,
        inv.lastChasedAt,
        inv.chaseCount,
        inv.createdAt,
      );
    }

    const paymentsSeed = [
      [
        "pay-demo-01",
        "inv-demo-01",
        inv1Total,
        "transfer",
        "SPEI-883412",
        isoDaysFromNow(-12),
      ],
      [
        "pay-demo-02",
        "inv-demo-02",
        inv2Total,
        "card",
        "VISA-4491",
        isoDaysFromNow(-15),
      ],
      [
        "pay-demo-03",
        "inv-demo-03",
        620000,
        "transfer",
        "ANTICIPO-50-SPEI",
        isoDaysFromNow(-6),
      ],
      [
        "pay-demo-04",
        "inv-demo-05",
        480000,
        "cash",
        "ABONO-PARCIAL-01",
        isoDaysFromNow(-18),
      ],
    ] as const;

    for (const pay of paymentsSeed) {
      insertPayment.run(...pay);
    }

    ctx.sqlite.exec("COMMIT;");
  } catch (error) {
    ctx.sqlite.exec("ROLLBACK;");
    throw error;
  }

  return {
    seeded: true,
    catalogCount: 6,
    quotesCount: 6,
    invoicesCount: 5,
  };
}

const isDirectExecution =
  typeof process !== "undefined" &&
  process.argv[1] &&
  process.argv[1].endsWith("seed.ts");

if (isDirectExecution) {
  const ctx = getDbContext();
  const result = seedDatabase(ctx);
  console.info("[cotizaflow-crm] Seed completed:", result);
}
