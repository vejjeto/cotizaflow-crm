"use client";

import { calculateQuoteTotals, formatCents } from "@/core/money";
import type {
  AnalyticsDto,
  CatalogItemDto,
  InvoiceDto,
  QuoteDto,
  QuoteStatus,
} from "@/core/workflow";
import {
  ArrowRightLeft,
  CheckCircle2,
  Copy,
  CreditCard,
  ExternalLink,
  FileDown,
  FileText,
  MessageCircle,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { type Locale, ThemeLangControls } from "./theme-lang-bar";

interface DashboardProps {
  initialCatalog: CatalogItemDto[];
  initialQuotes: QuoteDto[];
  initialInvoices: InvoiceDto[];
  initialAnalytics: AnalyticsDto;
}

interface DraftLine {
  key: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
}

const COPY = {
  es: {
    subtitle: "Cotizaciones 20s · Firma 1-clic · Cobrador WhatsApp",
    publicDemo: "Ver Firma Cliente",
    apiDocs: "API Docs",
    kpiPipeline: "Pipeline Cotizado",
    kpiApproval: "Tasa Aprobación",
    kpiCollected: "Cobrado",
    kpiOverdue: "Por Cobrar / Vencido",
    overdueSuffix: "vencido",
    tabQuotes: "Cotizaciones & Constructor Rápido",
    tabInvoices: "Facturas & Abonos",
    tabChaser: "Cobrador Automático",
    builderTitle: "Constructor Rápido de Cotización",
    catalogLabel: "Servicios del catálogo (1-clic para agregar)",
    clientName: "Cliente / Empresa",
    clientEmail: "Correo",
    clientPhone: "WhatsApp / Teléfono",
    quoteTitle: "Título del proyecto",
    discountPct: "Descuento (%)",
    taxPct: "IVA (%)",
    createQuote: "Crear Cotización",
    creating: "Guardando...",
    addCustomLine: "Agregar partida libre",
    copyLink: "Copiar link",
    copied: "Copiado",
    openClient: "Abrir vista cliente",
    downloadPdf: "PDF",
    convertInvoice: "Convertir a Factura",
    converting: "Convirtiendo...",
    invoicedBadge: "Facturada",
    recordPayment: "Registrar Abono",
    amountPlaceholder: "Monto (ej. 2500.00)",
    referencePlaceholder: "Referencia (SPEI / Folio)",
    submitPayment: "Aplicar Abono",
    chaserTitle: "Cola de Cobranza Escalada",
    chaserEmpty: "¡Todas las facturas están al corriente o liquidadas!",
    sendWhatsapp: "Enviar Cobro WhatsApp",
    chartTitle: "Cobrado vs Pendiente por Factura",
    collectedSeries: "Cobrado",
    pendingSeries: "Pendiente",
    chasesCount: "Recordatorios",
    balanceDue: "Saldo pendiente",
    daysOverdue: "días vencida",
    upcomingDue: "próxima a vencer",
    subtotal: "Subtotal",
    discount: "Descuento",
    tax: "Impuesto",
    total: "Total",
  },
  en: {
    subtitle: "20s Quotes · 1-Click Signature · WhatsApp Chaser",
    publicDemo: "Client Sign View",
    apiDocs: "API Docs",
    kpiPipeline: "Quoted Pipeline",
    kpiApproval: "Approval Rate",
    kpiCollected: "Collected",
    kpiOverdue: "Receivable / Overdue",
    overdueSuffix: "overdue",
    tabQuotes: "Quotes & Fast Builder",
    tabInvoices: "Invoices & Payments",
    tabChaser: "Auto Invoice Chaser",
    builderTitle: "Fast Quote Builder",
    catalogLabel: "Catalog items (1-click add)",
    clientName: "Client / Company",
    clientEmail: "Email",
    clientPhone: "WhatsApp / Phone",
    quoteTitle: "Project title",
    discountPct: "Discount (%)",
    taxPct: "Tax (%)",
    createQuote: "Create Quote",
    creating: "Saving...",
    addCustomLine: "Add custom line",
    copyLink: "Copy link",
    copied: "Copied",
    openClient: "Open client view",
    downloadPdf: "PDF",
    convertInvoice: "Convert to Invoice",
    converting: "Converting...",
    invoicedBadge: "Invoiced",
    recordPayment: "Record Payment",
    amountPlaceholder: "Amount (e.g. 2500.00)",
    referencePlaceholder: "Reference (Wire / ID)",
    submitPayment: "Apply Payment",
    chaserTitle: "Escalated Invoice Chaser Queue",
    chaserEmpty: "All invoices are paid or current!",
    sendWhatsapp: "Send WhatsApp Reminder",
    chartTitle: "Collected vs Pending by Invoice",
    collectedSeries: "Collected",
    pendingSeries: "Pending",
    chasesCount: "Reminders",
    balanceDue: "Balance due",
    daysOverdue: "days overdue",
    upcomingDue: "upcoming",
    subtotal: "Subtotal",
    discount: "Discount",
    tax: "Tax",
    total: "Total",
  },
} as const;

const STATUS_STYLE: Record<QuoteStatus, string> = {
  draft: "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-300",
  sent: "bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300",
  viewed:
    "bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300",
  approved:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300",
  invoiced:
    "bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300",
  rejected: "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300",
};

const STAGE_STYLE: Record<string, string> = {
  overdue_15d:
    "border-rose-500/40 bg-rose-500/10 text-rose-600 dark:text-rose-300",
  overdue_7d:
    "border-orange-500/40 bg-orange-500/10 text-orange-600 dark:text-orange-300",
  overdue_3d:
    "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  upcoming: "border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300",
};

export function CotizaFlowDashboard({
  initialCatalog,
  initialQuotes,
  initialInvoices,
  initialAnalytics,
}: DashboardProps) {
  const [locale, setLocale] = useState<Locale>("es");
  const [activeTab, setActiveTab] = useState<"quotes" | "invoices" | "chaser">(
    "quotes",
  );
  const [quotes, setQuotes] = useState<QuoteDto[]>(initialQuotes);
  const [invoices, setInvoices] = useState<InvoiceDto[]>(initialInvoices);
  const [analytics, setAnalytics] = useState<AnalyticsDto>(initialAnalytics);
  const [feedback, setFeedback] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Fast Quote Builder state
  const [clientName, setClientName] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [clientPhone, setClientPhone] = useState("+52155");
  const [title, setTitle] = useState("");
  const [discountPct, setDiscountPct] = useState("0");
  const [taxPct, setTaxPct] = useState("16");
  const [lines, setLines] = useState<DraftLine[]>(() => {
    const first = initialCatalog[0];
    return first
      ? [
          {
            key: "line-init-1",
            description: first.name,
            quantity: 1,
            unitPriceCents: first.unitPriceCents,
          },
        ]
      : [];
  });
  const [isCreating, setIsCreating] = useState(false);

  // Payment inline form state
  const [payingInvoiceId, setPayingInvoiceId] = useState<string | null>(null);
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState<"transfer" | "card" | "cash">(
    "transfer",
  );
  const [payRef, setPayRef] = useState("");

  // Last WhatsApp chaser link opened/generated
  const [lastWhatsappUrl, setLastWhatsappUrl] = useState<string | null>(null);

  const t = COPY[locale];

  const liveTotals = useMemo(() => {
    const dBps = Math.min(
      10_000,
      Math.max(0, Math.round((Number.parseFloat(discountPct) || 0) * 100)),
    );
    const tBps = Math.min(
      10_000,
      Math.max(0, Math.round((Number.parseFloat(taxPct) || 0) * 100)),
    );
    const safeLines = lines
      .filter((l) => l.quantity > 0 && l.unitPriceCents >= 0)
      .map((l) => ({
        quantity: Math.trunc(l.quantity),
        unitPriceCents: Math.trunc(l.unitPriceCents),
      }));
    return calculateQuoteTotals(safeLines, dBps, tBps);
  }, [lines, discountPct, taxPct]);

  const chaserQueue = useMemo(() => {
    return invoices
      .filter((inv) => inv.status !== "paid" && inv.chaser !== null)
      .sort((a, b) => {
        const rankDiff =
          (b.chaser?.urgencyRank ?? 0) - (a.chaser?.urgencyRank ?? 0);
        if (rankDiff !== 0) return rankDiff;
        return (b.chaser?.daysOverdue ?? 0) - (a.chaser?.daysOverdue ?? 0);
      });
  }, [invoices]);

  const chartData = useMemo(
    () =>
      analytics.revenueByBucket.map((b) => ({
        name: b.name,
        collected: Math.round(b.collectedCents / 100),
        pending: Math.round(b.pendingCents / 100),
      })),
    [analytics],
  );

  async function refreshAll() {
    const [qRes, iRes, aRes] = await Promise.all([
      fetch("/api/quotes", { cache: "no-store" }),
      fetch("/api/invoices", { cache: "no-store" }),
      fetch("/api/analytics", { cache: "no-store" }),
    ]);
    if (qRes.ok) {
      const data = (await qRes.json()) as { quotes: QuoteDto[] };
      setQuotes(data.quotes);
    }
    if (iRes.ok) {
      const data = (await iRes.json()) as { invoices: InvoiceDto[] };
      setInvoices(data.invoices);
    }
    if (aRes.ok) {
      const data = (await aRes.json()) as { analytics: AnalyticsDto };
      setAnalytics(data.analytics);
    }
  }

  function addCatalogItem(item: CatalogItemDto) {
    setLines((prev) => [
      ...prev,
      {
        key: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        description: item.name,
        quantity: 1,
        unitPriceCents: item.unitPriceCents,
      },
    ]);
  }

  function addCustomLine() {
    setLines((prev) => [
      ...prev,
      {
        key: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        description: "Servicio personalizado",
        quantity: 1,
        unitPriceCents: 100000,
      },
    ]);
  }

  function removeLine(key: string) {
    setLines((prev) => prev.filter((l) => l.key !== key));
  }

  async function handleCreateQuote(e: React.FormEvent) {
    e.preventDefault();
    if (lines.length === 0) {
      setFeedback({
        type: "err",
        text: "Agrega al menos un concepto del catálogo.",
      });
      return;
    }
    setIsCreating(true);
    setFeedback(null);
    try {
      const discountBps = Math.min(
        10_000,
        Math.max(0, Math.round((Number.parseFloat(discountPct) || 0) * 100)),
      );
      const taxBps = Math.min(
        10_000,
        Math.max(0, Math.round((Number.parseFloat(taxPct) || 0) * 100)),
      );
      const res = await fetch("/api/quotes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          clientName,
          clientEmail,
          clientPhone,
          title,
          status: "sent",
          discountBps,
          taxBps,
          items: lines.map((l) => ({
            description: l.description,
            quantity: Math.max(1, Math.trunc(l.quantity)),
            unitPriceCents: Math.max(0, Math.trunc(l.unitPriceCents)),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.detail || "No se pudo crear la cotización.",
        });
        return;
      }
      setClientName("");
      setClientEmail("");
      setTitle("");
      setFeedback({
        type: "ok",
        text: `Cotización ${data.quote.quoteNumber} creada · enlace público /q/${data.quote.publicToken}`,
      });
      await refreshAll();
    } finally {
      setIsCreating(false);
    }
  }

  async function handleConvertQuote(quoteId: string) {
    setBusyId(quoteId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/quotes/${quoteId}/convert`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dueInDays: 15 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.detail || "No se pudo convertir a factura.",
        });
        return;
      }
      setFeedback({
        type: "ok",
        text: `Factura ${data.invoice.invoiceNumber} generada atómicamente.`,
      });
      await refreshAll();
      setActiveTab("invoices");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRecordPayment(invoiceId: string) {
    const parsedFloat = Number.parseFloat(payAmount);
    const amountCents = Math.round(parsedFloat * 100);
    if (!Number.isFinite(amountCents) || amountCents <= 0) {
      setFeedback({ type: "err", text: "Ingresa un monto mayor a cero." });
      return;
    }
    setBusyId(invoiceId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amountCents,
          method: payMethod,
          reference: payRef.trim() || "ABONO-CRM",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.detail || "No se pudo registrar el abono.",
        });
        return;
      }
      setPayingInvoiceId(null);
      setPayAmount("");
      setPayRef("");
      setFeedback({
        type: "ok",
        text: `Abono de ${formatCents(amountCents)} registrado en ${data.invoice.invoiceNumber}.`,
      });
      await refreshAll();
    } finally {
      setBusyId(null);
    }
  }

  async function handleChaseInvoice(invoiceId: string) {
    setBusyId(invoiceId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/invoices/${invoiceId}/chase`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "err",
          text: data.detail || "No se pudo registrar el recordatorio.",
        });
        return;
      }
      setLastWhatsappUrl(data.reminder.whatsappUrl);
      setFeedback({
        type: "ok",
        text: `Cobro #${data.invoice.chaseCount} registrado para ${data.invoice.invoiceNumber}. Enlace WhatsApp listo.`,
      });
      await refreshAll();
    } finally {
      setBusyId(null);
    }
  }

  function copyPublicUrl(token: string) {
    const url = `${window.location.origin}/q/${token}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 1800);
  }

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-900 dark:bg-[#09090b] dark:text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-zinc-200 bg-white/85 backdrop-blur dark:border-zinc-800/80 dark:bg-zinc-950/85">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight sm:text-lg">
                CotizaFlow CRM
              </h1>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {t.subtitle}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/q/demo-quote-01"
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-500/20 dark:text-indigo-300"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              {t.publicDemo}
            </Link>
            <Link
              href="/api/docs"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
            >
              {t.apiDocs}
            </Link>
            <ThemeLangControls locale={locale} onLocaleChange={setLocale} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {/* KPI Row */}
        <section
          aria-label="KPIs"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {t.kpiPipeline}
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums">
              {formatCents(analytics.pipelineQuotedCents)}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              {analytics.totalQuotesCount} cotizaciones
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {t.kpiApproval}
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
              {analytics.approvalRatePct}%
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              {analytics.approvedQuotesCount} / {analytics.totalQuotesCount}{" "}
              aprobadas
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {t.kpiCollected}
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-indigo-600 dark:text-indigo-400">
              {formatCents(analytics.collectedCents)}
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              {analytics.invoicesCount} facturas emitidas
            </p>
          </div>
          <div className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              {t.kpiOverdue}
            </p>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">
              {formatCents(analytics.pendingCents)}
            </p>
            <p className="mt-1 text-xs text-rose-500 tabular-nums">
              {formatCents(analytics.overdueCents)} {t.overdueSuffix} (
              {analytics.overdueInvoicesCount})
            </p>
          </div>
        </section>

        {/* Feedback Banner */}
        {feedback ? (
          <output
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-3 text-sm ${
              feedback.type === "ok"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                : "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300"
            }`}
          >
            <span>{feedback.text}</span>
            {lastWhatsappUrl && feedback.type === "ok" ? (
              <a
                href={lastWhatsappUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-medium text-white hover:bg-emerald-500"
              >
                <MessageCircle className="h-3.5 w-3.5" />
                Abrir wa.me
              </a>
            ) : null}
          </output>
        ) : null}

        {/* Tabs */}
        <nav
          aria-label="CRM sections"
          className="flex flex-wrap gap-2 border-b border-zinc-200 pb-3 dark:border-zinc-800"
        >
          <button
            type="button"
            onClick={() => setActiveTab("quotes")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === "quotes"
                ? "bg-indigo-600 text-white shadow-sm"
                : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900"
            }`}
          >
            <FileText className="h-4 w-4" />
            {t.tabQuotes}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("invoices")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === "invoices"
                ? "bg-indigo-600 text-white shadow-sm"
                : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900"
            }`}
          >
            <Receipt className="h-4 w-4" />
            {t.tabInvoices}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("chaser")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === "chaser"
                ? "bg-indigo-600 text-white shadow-sm"
                : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900"
            }`}
          >
            <MessageCircle className="h-4 w-4" />
            {t.tabChaser}
            {chaserQueue.length > 0 ? (
              <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[11px] font-bold text-white">
                {chaserQueue.length}
              </span>
            ) : null}
          </button>
        </nav>

        {/* TAB 1: Quotes & Fast Builder */}
        {activeTab === "quotes" ? (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Fast Quote Builder */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950 lg:col-span-5">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                {t.builderTitle}
              </h2>

              <div className="mt-3">
                <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  {t.catalogLabel}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {initialCatalog.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => addCatalogItem(item)}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-800 transition hover:border-indigo-500 hover:text-indigo-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-indigo-500"
                    >
                      <Plus className="h-3 w-3" />
                      {item.name.slice(0, 26)} ·{" "}
                      {formatCents(item.unitPriceCents)}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleCreateQuote} className="mt-4 space-y-3">
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    required
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder={t.clientName}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                  />
                  <input
                    required
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder={t.clientEmail}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                  />
                </div>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <input
                    required
                    value={clientPhone}
                    onChange={(e) => setClientPhone(e.target.value)}
                    placeholder={t.clientPhone}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                  />
                  <input
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={t.quoteTitle}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs dark:border-zinc-700 dark:bg-zinc-900"
                  />
                </div>

                {/* Line items */}
                <div className="space-y-2 rounded-xl border border-zinc-200 bg-zinc-50/70 p-3 dark:border-zinc-800 dark:bg-zinc-900/50">
                  {lines.map((line) => (
                    <div
                      key={line.key}
                      className="grid grid-cols-12 items-center gap-1.5"
                    >
                      <input
                        value={line.description}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l) =>
                              l.key === line.key
                                ? { ...l, description: e.target.value }
                                : l,
                            ),
                          )
                        }
                        className="col-span-6 rounded-md border border-zinc-300 bg-white px-2 py-1 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <input
                        type="number"
                        min={1}
                        value={line.quantity}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l) =>
                              l.key === line.key
                                ? {
                                    ...l,
                                    quantity: Math.max(
                                      1,
                                      Number.parseInt(e.target.value, 10) || 1,
                                    ),
                                  }
                                : l,
                            ),
                          )
                        }
                        className="col-span-2 rounded-md border border-zinc-300 bg-white px-2 py-1 text-right text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <input
                        type="number"
                        min={0}
                        step="0.01"
                        value={(line.unitPriceCents / 100).toFixed(2)}
                        onChange={(e) =>
                          setLines((prev) =>
                            prev.map((l) =>
                              l.key === line.key
                                ? {
                                    ...l,
                                    unitPriceCents: Math.max(
                                      0,
                                      Math.round(
                                        (Number.parseFloat(e.target.value) ||
                                          0) * 100,
                                      ),
                                    ),
                                  }
                                : l,
                            ),
                          )
                        }
                        className="col-span-3 rounded-md border border-zinc-300 bg-white px-2 py-1 text-right text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <button
                        type="button"
                        onClick={() => removeLine(line.key)}
                        aria-label="Eliminar partida"
                        className="col-span-1 flex justify-center text-zinc-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={addCustomLine}
                    className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    + {t.addCustomLine}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <label className="text-xs text-zinc-500">
                    {t.discountPct}
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={discountPct}
                      onChange={(e) => setDiscountPct(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </label>
                  <label className="text-xs text-zinc-500">
                    {t.taxPct}
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.5"
                      value={taxPct}
                      onChange={(e) => setTaxPct(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </label>
                </div>

                <div className="space-y-1 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs tabular-nums dark:border-zinc-800 dark:bg-zinc-900">
                  <div className="flex justify-between text-zinc-500">
                    <span>{t.subtotal}</span>
                    <span>{formatCents(liveTotals.subtotalCents)}</span>
                  </div>
                  {liveTotals.discountCents > 0 ? (
                    <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                      <span>{t.discount}</span>
                      <span>-{formatCents(liveTotals.discountCents)}</span>
                    </div>
                  ) : null}
                  <div className="flex justify-between text-zinc-500">
                    <span>{t.tax}</span>
                    <span>{formatCents(liveTotals.taxCents)}</span>
                  </div>
                  <div className="flex justify-between border-t border-zinc-200 pt-1.5 text-sm font-bold dark:border-zinc-700">
                    <span>{t.total}</span>
                    <span>{formatCents(liveTotals.totalCents)}</span>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isCreating}
                  className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-indigo-500 disabled:opacity-50"
                >
                  {isCreating ? t.creating : t.createQuote}
                </button>
              </form>
            </section>

            {/* Quotes list */}
            <section className="space-y-3 lg:col-span-7">
              {quotes.map((q) => (
                <article
                  key={q.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-4 transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-950 dark:hover:border-zinc-700"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          {q.quoteNumber}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${STATUS_STYLE[q.status]}`}
                        >
                          {q.status}
                        </span>
                        {q.signerName ? (
                          <span className="inline-flex items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            {q.signerName}
                          </span>
                        ) : null}
                      </div>
                      <h3 className="mt-1 text-sm font-semibold">{q.title}</h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {q.clientName} · {q.clientEmail} · Vigente:{" "}
                        {q.validUntil}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-bold tabular-nums">
                        {formatCents(q.totalCents)}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        {q.items.length} partida
                        {q.items.length === 1 ? "" : "s"}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-3 dark:border-zinc-900">
                    <button
                      type="button"
                      onClick={() => copyPublicUrl(q.publicToken)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copiedToken === q.publicToken ? t.copied : t.copyLink}
                    </button>
                    <Link
                      href={`/q/${q.publicToken}`}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      {t.openClient}
                    </Link>
                    <a
                      href={`/api/quotes/${q.id}/pdf`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      {t.downloadPdf}
                    </a>
                    {q.status === "approved" ? (
                      <button
                        type="button"
                        disabled={busyId === q.id}
                        onClick={() => handleConvertQuote(q.id)}
                        className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                      >
                        <ArrowRightLeft className="h-3.5 w-3.5" />
                        {busyId === q.id ? t.converting : t.convertInvoice}
                      </button>
                    ) : null}
                    {q.status === "invoiced" ? (
                      <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {t.invoicedBadge}
                      </span>
                    ) : null}
                  </div>
                </article>
              ))}
            </section>
          </div>
        ) : null}

        {/* TAB 2: Invoices & Payments */}
        {activeTab === "invoices" ? (
          <section className="space-y-4">
            {invoices.map((inv) => {
              const pct =
                inv.totalCents > 0
                  ? Math.min(
                      100,
                      Math.round((inv.paidCents / inv.totalCents) * 100),
                    )
                  : 100;
              const isPaying = payingInvoiceId === inv.id;

              return (
                <article
                  key={inv.id}
                  className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-semibold text-indigo-600 dark:text-indigo-400">
                          {inv.invoiceNumber}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                            inv.status === "paid"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : inv.status === "overdue"
                                ? "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300"
                                : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                          }`}
                        >
                          {inv.status}
                        </span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold">
                        {inv.clientName}
                      </h3>
                      <p className="text-xs text-zinc-500">
                        Vence: {inv.dueDate} · Tel: {inv.clientPhone}
                      </p>
                    </div>

                    <div className="text-right tabular-nums">
                      <p className="text-base font-bold">
                        {formatCents(inv.paidCents)}{" "}
                        <span className="text-xs font-normal text-zinc-500">
                          / {formatCents(inv.totalCents)}
                        </span>
                      </p>
                      <p className="text-xs text-zinc-500">
                        {t.balanceDue}:{" "}
                        <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {formatCents(inv.balanceCents)}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Progress bar */}
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                    <div
                      className={`h-full transition-all ${
                        inv.status === "paid"
                          ? "bg-emerald-500"
                          : inv.status === "overdue"
                            ? "bg-rose-500"
                            : "bg-indigo-500"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-2 text-xs text-zinc-500">
                      {inv.payments.map((p) => (
                        <span
                          key={p.id}
                          className="rounded-md bg-zinc-100 px-2 py-0.5 font-mono dark:bg-zinc-900"
                        >
                          {formatCents(p.amountCents)} · {p.method} (
                          {p.reference})
                        </span>
                      ))}
                    </div>

                    {inv.balanceCents > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPayingInvoiceId(isPaying ? null : inv.id);
                          setPayAmount((inv.balanceCents / 100).toFixed(2));
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        {t.recordPayment}
                      </button>
                    ) : null}
                  </div>

                  {isPaying ? (
                    <div className="mt-3 grid gap-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 dark:border-zinc-800 dark:bg-zinc-900 sm:grid-cols-4">
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        placeholder={t.amountPlaceholder}
                        className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs tabular-nums dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <select
                        value={payMethod}
                        onChange={(e) =>
                          setPayMethod(
                            e.target.value as "transfer" | "card" | "cash",
                          )
                        }
                        className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                      >
                        <option value="transfer">Transferencia / SPEI</option>
                        <option value="card">Tarjeta</option>
                        <option value="cash">Efectivo</option>
                      </select>
                      <input
                        value={payRef}
                        onChange={(e) => setPayRef(e.target.value)}
                        placeholder={t.referencePlaceholder}
                        className="rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-xs dark:border-zinc-700 dark:bg-zinc-950"
                      />
                      <button
                        type="button"
                        disabled={busyId === inv.id}
                        onClick={() => handleRecordPayment(inv.id)}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                      >
                        {t.submitPayment}
                      </button>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </section>
        ) : null}

        {/* TAB 3: Automated Invoice Chaser + Recharts */}
        {activeTab === "chaser" ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <section className="space-y-3 lg:col-span-7">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-rose-500">
                {t.chaserTitle}
              </h2>
              {chaserQueue.length === 0 ? (
                <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-sm text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950">
                  {t.chaserEmpty}
                </div>
              ) : (
                chaserQueue.map((inv) => {
                  const reminder = inv.chaser!;
                  return (
                    <article
                      key={inv.id}
                      className="rounded-2xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-950"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold">
                            {inv.invoiceNumber}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${STAGE_STYLE[reminder.stage] ?? ""}`}
                          >
                            {reminder.stage}
                          </span>
                          <span className="text-xs text-zinc-500">
                            {reminder.daysOverdue > 0
                              ? `${reminder.daysOverdue} ${t.daysOverdue}`
                              : t.upcomingDue}
                          </span>
                        </div>
                        <span className="text-sm font-bold tabular-nums text-rose-600 dark:text-rose-400">
                          {formatCents(reminder.balanceCents)}
                        </span>
                      </div>

                      <p className="mt-1 text-sm font-semibold">
                        {inv.clientName} · {inv.clientPhone}
                      </p>

                      <blockquote className="mt-2 rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs leading-relaxed text-zinc-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300">
                        {reminder.whatsappMessage}
                      </blockquote>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-zinc-500">
                          {t.chasesCount}: {inv.chaseCount}
                        </span>
                        <div className="flex items-center gap-2">
                          <a
                            href={reminder.whatsappUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            wa.me
                          </a>
                          <button
                            type="button"
                            disabled={busyId === inv.id}
                            onClick={() => handleChaseInvoice(inv.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            {t.sendWhatsapp}
                          </button>
                        </div>
                      </div>
                    </article>
                  );
                })
              )}
            </section>

            {/* Recharts Collected vs Pending */}
            <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-950 lg:col-span-5">
              <h2 className="text-sm font-semibold">{t.chartTitle}</h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                {t.collectedSeries}: {formatCents(analytics.collectedCents)} ·{" "}
                {t.pendingSeries}: {formatCents(analytics.pendingCents)}
              </p>
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#27272a" />
                    <XAxis dataKey="name" stroke="#71717a" fontSize={12} />
                    <YAxis stroke="#71717a" fontSize={12} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#18181b",
                        borderColor: "#27272a",
                        borderRadius: "10px",
                        color: "#f4f4f5",
                      }}
                    />
                    <Bar
                      dataKey="collected"
                      name={t.collectedSeries}
                      fill="#10b981"
                      radius={[4, 4, 0, 0]}
                    />
                    <Bar
                      dataKey="pending"
                      name={t.pendingSeries}
                      fill="#f43f5e"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>
        ) : null}
      </main>
    </div>
  );
}
