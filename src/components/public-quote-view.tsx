"use client";

import { applyBpsCents, formatCents } from "@/core/money";
import type { QuoteDto } from "@/core/workflow";
import {
  ArrowLeft,
  CheckCircle2,
  Eraser,
  FileDown,
  PenTool,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { type Locale, ThemeLangControls } from "./theme-lang-bar";

export function PublicQuoteView({ initialQuote }: { initialQuote: QuoteDto }) {
  const [locale, setLocale] = useState<Locale>("es");
  const [quote, setQuote] = useState<QuoteDto>(initialQuote);
  const [signerName, setSignerName] = useState(initialQuote.clientName);
  const [hasStroke, setHasStroke] = useState(false);
  const [isDrawing, setIsDrawing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const discountCents = applyBpsCents(quote.subtotalCents, quote.discountBps);
  const taxableCents = quote.subtotalCents - discountCents;
  const taxCents = applyBpsCents(taxableCents, quote.taxBps);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#18181b";
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
  }, []);

  function getPoint(
    e: React.PointerEvent<HTMLCanvasElement>,
  ): { x: number; y: number } | null {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const pt = getPoint(e);
    const ctx = canvasRef.current?.getContext("2d");
    if (!pt || !ctx) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(pt.x + 0.1, pt.y + 0.1);
    ctx.stroke();
    setIsDrawing(true);
    setHasStroke(true);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawing) return;
    const pt = getPoint(e);
    const ctx = canvasRef.current?.getContext("2d");
    if (!pt || !ctx) return;
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
  }

  function handlePointerUp() {
    setIsDrawing(false);
  }

  function clearCanvas() {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  }

  async function handleApprove(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    if (!signerName.trim()) {
      setErrorMsg(
        locale === "es"
          ? "Ingresa el nombre completo del firmante."
          : "Enter the signer's full name.",
      );
      return;
    }
    if (!hasStroke || !canvasRef.current) {
      setErrorMsg(
        locale === "es"
          ? "Dibuja tu firma en el recuadro antes de aprobar."
          : "Draw your signature in the pad before approving.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const signatureDataUrl = canvasRef.current.toDataURL("image/png");
      const res = await fetch(`/api/quotes/${quote.publicToken}/approve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          signerName: signerName.trim(),
          signatureDataUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.detail || "No se pudo aprobar la cotización.");
        return;
      }
      setQuote(data.quote);
    } finally {
      setSubmitting(false);
    }
  }

  const isAlreadyApproved =
    quote.status === "approved" || quote.status === "invoiced";

  return (
    <div className="min-h-screen bg-zinc-50 px-4 py-6 text-zinc-900 dark:bg-[#09090b] dark:text-zinc-100 sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/demo"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 hover:text-indigo-500"
          >
            <ArrowLeft className="h-4 w-4" />
            {locale === "es" ? "Volver al CRM" : "Back to CRM"}
          </Link>
          <div className="flex items-center gap-2">
            <a
              href={`/api/quotes/${quote.id}/pdf`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200"
            >
              <FileDown className="h-3.5 w-3.5" />
              {locale === "es" ? "Descargar PDF" : "Download PDF"}
            </a>
            <ThemeLangControls locale={locale} onLocaleChange={setLocale} />
          </div>
        </header>

        <main className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-200 pb-5 dark:border-zinc-800">
            <div>
              <p className="font-mono text-xs font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                CotizaFlow CRM · {quote.quoteNumber}
              </p>
              <h1 className="mt-1 text-xl font-bold">{quote.title}</h1>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                {quote.clientName} · {quote.clientEmail}
              </p>
            </div>
            <div className="text-right">
              <span
                className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold uppercase ${
                  isAlreadyApproved
                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                    : "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300"
                }`}
              >
                {quote.status}
              </span>
              <p className="mt-2 text-xs text-zinc-500">
                {locale === "es" ? "Vigente hasta:" : "Valid until:"}{" "}
                <span className="font-mono">{quote.validUntil}</span>
              </p>
            </div>
          </div>

          {/* Itemized Breakdown */}
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-zinc-200 text-xs uppercase text-zinc-500 dark:border-zinc-800">
                  <th className="py-2">
                    {locale === "es" ? "Concepto" : "Description"}
                  </th>
                  <th className="py-2 text-right">
                    {locale === "es" ? "Cant." : "Qty"}
                  </th>
                  <th className="py-2 text-right">
                    {locale === "es" ? "Unitario" : "Unit"}
                  </th>
                  <th className="py-2 text-right">
                    {locale === "es" ? "Importe" : "Amount"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-900">
                {quote.items.map((item) => (
                  <tr key={item.id}>
                    <td className="py-3 pr-4 font-medium">
                      {item.description}
                    </td>
                    <td className="py-3 text-right tabular-nums">
                      {item.quantity}
                    </td>
                    <td className="py-3 text-right tabular-nums">
                      {formatCents(item.unitPriceCents)}
                    </td>
                    <td className="py-3 text-right font-semibold tabular-nums">
                      {formatCents(item.lineTotalCents)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals */}
          <div className="mt-5 ml-auto max-w-xs space-y-1.5 rounded-xl bg-zinc-50 p-4 text-sm tabular-nums dark:bg-zinc-900">
            <div className="flex justify-between text-zinc-500">
              <span>Subtotal</span>
              <span>{formatCents(quote.subtotalCents)}</span>
            </div>
            {discountCents > 0 ? (
              <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
                <span>
                  {locale === "es" ? "Descuento" : "Discount"} (
                  {(quote.discountBps / 100).toFixed(0)}%)
                </span>
                <span>-{formatCents(discountCents)}</span>
              </div>
            ) : null}
            <div className="flex justify-between text-zinc-500">
              <span>
                {locale === "es" ? "Impuesto" : "Tax"} (
                {(quote.taxBps / 100).toFixed(0)}%)
              </span>
              <span>{formatCents(taxCents)}</span>
            </div>
            <div className="flex justify-between border-t border-zinc-200 pt-2 text-base font-bold dark:border-zinc-700">
              <span>TOTAL</span>
              <span>{formatCents(quote.totalCents)}</span>
            </div>
          </div>

          {/* Signature Pad or Approved Confirmation */}
          <section className="mt-6 border-t border-zinc-200 pt-6 dark:border-zinc-800">
            {isAlreadyApproved ? (
              <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
                <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-5 w-5" />
                  <h2 className="text-sm font-semibold">
                    {locale === "es"
                      ? "Cotización Aprobada y Firmada"
                      : "Quote Approved & Signed"}
                  </h2>
                </div>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300">
                  {locale === "es" ? "Firmado por:" : "Signed by:"}{" "}
                  <strong>{quote.signerName}</strong> · {quote.approvedAt}
                </p>
                {quote.signatureDataUrl ? (
                  <img
                    src={quote.signatureDataUrl}
                    alt={`Firma de ${quote.signerName ?? "cliente"}`}
                    className="mt-3 max-h-24 rounded-lg border border-zinc-200 bg-white p-2"
                  />
                ) : null}
              </div>
            ) : (
              <form onSubmit={handleApprove} className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="inline-flex items-center gap-2 text-sm font-semibold">
                    <PenTool className="h-4 w-4 text-indigo-500" />
                    {locale === "es"
                      ? "Firma Electrónica de Aprobación"
                      : "Electronic Approval Signature"}
                  </h2>
                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-900"
                  >
                    <Eraser className="h-3.5 w-3.5" />
                    {locale === "es" ? "Limpiar" : "Clear"}
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="signer-name"
                    className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
                  >
                    {locale === "es"
                      ? "Nombre completo de quien autoriza"
                      : "Authorized signer full name"}
                  </label>
                  <input
                    id="signer-name"
                    required
                    value={signerName}
                    onChange={(e) => setSignerName(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                  />
                </div>

                <div>
                  <canvas
                    ref={canvasRef}
                    width={640}
                    height={180}
                    aria-label="Canvas de firma del cliente"
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    className="h-44 w-full touch-none rounded-xl border-2 border-dashed border-zinc-300 bg-white dark:border-zinc-700"
                  />
                  <p className="mt-1 text-xs text-zinc-500">
                    {locale === "es"
                      ? "Dibuja tu firma con mouse o dedo dentro del recuadro."
                      : "Draw your signature with mouse or touch inside the box."}
                  </p>
                </div>

                {errorMsg ? (
                  <p
                    role="alert"
                    className="rounded-lg bg-rose-500/10 px-3 py-2 text-xs text-rose-600 dark:text-rose-300"
                  >
                    {errorMsg}
                  </p>
                ) : null}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:opacity-50"
                >
                  {submitting
                    ? locale === "es"
                      ? "Registrando aprobación..."
                      : "Recording approval..."
                    : locale === "es"
                      ? "Aprobar y Firmar Cotización"
                      : "Approve & Sign Quote"}
                </button>
              </form>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
