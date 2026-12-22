import { calculateBalanceCents, formatCents } from "./money";

export type ChaserStage =
  | "upcoming"
  | "overdue_3d"
  | "overdue_7d"
  | "overdue_15d";

export interface ChaserInvoiceInput {
  invoiceNumber: string;
  clientName: string;
  clientPhone: string;
  totalCents: number;
  paidCents: number;
  dueDate: string;
}

export interface ChaserReminder {
  stage: ChaserStage;
  daysOverdue: number;
  urgencyRank: number;
  balanceCents: number;
  whatsappPhone: string;
  whatsappMessage: string;
  whatsappUrl: string;
  emailSubject: string;
  emailBody: string;
}

function parseUtcDateStart(isoOrDate: string): number {
  const datePart = isoOrDate.slice(0, 10);
  const parts = datePart.split("-").map((p) => Number.parseInt(p, 10));
  const year = parts[0] ?? 1970;
  const month = (parts[1] ?? 1) - 1;
  const day = parts[2] ?? 1;
  return Date.UTC(year, month, day);
}

export function computeDaysOverdue(
  dueDate: string,
  now: Date = new Date(),
): number {
  const todayUtc = Date.UTC(
    now.getUTCFullYear(),
    now.getUTCMonth(),
    now.getUTCDate(),
  );
  const dueUtc = parseUtcDateStart(dueDate);
  return Math.floor((todayUtc - dueUtc) / 86_400_000);
}

export function computeChaserStage(
  dueDate: string,
  now: Date = new Date(),
): ChaserStage {
  const daysOverdue = computeDaysOverdue(dueDate, now);
  if (daysOverdue >= 15) return "overdue_15d";
  if (daysOverdue >= 7) return "overdue_7d";
  if (daysOverdue >= 3) return "overdue_3d";
  return "upcoming";
}

function urgencyRankForStage(stage: ChaserStage): number {
  switch (stage) {
    case "overdue_15d":
      return 4;
    case "overdue_7d":
      return 3;
    case "overdue_3d":
      return 2;
    case "upcoming":
      return 1;
  }
}

export function normalizeWhatsappPhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

export function buildChaserReminder(
  invoice: ChaserInvoiceInput,
  now: Date = new Date(),
): ChaserReminder {
  const daysOverdue = computeDaysOverdue(invoice.dueDate, now);
  const stage = computeChaserStage(invoice.dueDate, now);
  const balanceCents = calculateBalanceCents(
    invoice.totalCents,
    invoice.paidCents,
  );
  const amountText = formatCents(balanceCents);
  const whatsappPhone = normalizeWhatsappPhone(invoice.clientPhone);

  let whatsappMessage: string;
  let emailSubject: string;
  let emailBody: string;

  switch (stage) {
    case "upcoming": {
      const daysUntil = Math.max(0, -daysOverdue);
      const timing =
        daysUntil === 0
          ? "vence hoy"
          : `vence el ${invoice.dueDate} (en ${daysUntil} día${daysUntil === 1 ? "" : "s"})`;
      whatsappMessage = `Hola ${invoice.clientName}, te recordamos amablemente que la factura ${invoice.invoiceNumber} por un saldo de ${amountText} ${timing}. Si ya realizaste el pago, por favor compártenos tu comprobante. ¡Gracias por tu confianza!`;
      emailSubject = `Recordatorio amistoso: Factura ${invoice.invoiceNumber} (${amountText})`;
      emailBody = `Estimado equipo de ${invoice.clientName},\n\nLes compartimos un recordatorio cordial de que la factura ${invoice.invoiceNumber} con saldo pendiente de ${amountText} ${timing}.\n\nQuedamos atentos para confirmar su comprobante de pago.\n\nSaludos,\nCotizaFlow CRM`;
      break;
    }
    case "overdue_3d": {
      whatsappMessage = `Hola ${invoice.clientName}, notamos que la factura ${invoice.invoiceNumber} por ${amountText} presenta ${daysOverdue} días de vencimiento (fecha límite ${invoice.dueDate}). ¿Podrías confirmarnos fecha estimada de pago o enviarnos el comprobante? ¡Muchas gracias!`;
      emailSubject = `Seguimiento de pago: Factura ${invoice.invoiceNumber} (${daysOverdue} días vencida)`;
      emailBody = `Estimado equipo de ${invoice.clientName},\n\nLa factura ${invoice.invoiceNumber} con saldo de ${amountText} venció hace ${daysOverdue} días (${invoice.dueDate}).\n\nAgradeceremos mucho su confirmación de transferencia o fecha programada de pago.\n\nSaludos,\nCotizaFlow CRM`;
      break;
    }
    case "overdue_7d": {
      whatsappMessage = `Hola ${invoice.clientName}, hacemos un segundo seguimiento formal por la factura ${invoice.invoiceNumber} con saldo pendiente de ${amountText} (${daysOverdue} días de atraso desde el ${invoice.dueDate}). Agradeceremos regularizarla a la brevedad para evitar pausas en el servicio.`;
      emailSubject = `Aviso de vencimiento (${daysOverdue} días): Factura ${invoice.invoiceNumber}`;
      emailBody = `Estimado equipo de ${invoice.clientName},\n\nRegistramos un atraso de ${daysOverdue} días en la factura ${invoice.invoiceNumber} por un saldo pendiente de ${amountText} (vencimiento: ${invoice.dueDate}).\n\nSolicitamos amablemente programar su liquidación esta semana y compartir el comprobante correspondiente.\n\nAtentamente,\nCotizaFlow CRM`;
      break;
    }
    case "overdue_15d": {
      whatsappMessage = `Aviso urgente para ${invoice.clientName}: la factura ${invoice.invoiceNumber} por ${amountText} acumula ${daysOverdue} días vencida (venció el ${invoice.dueDate}). Requerimos confirmación de pago hoy mismo o acuerdo de abono para evitar la suspensión administrativa de la cuenta.`;
      emailSubject = `URGENTE: Saldo vencido +15 días · Factura ${invoice.invoiceNumber} (${amountText})`;
      emailBody = `Estimado equipo de ${invoice.clientName},\n\nLa factura ${invoice.invoiceNumber} presenta un saldo vencido de ${amountText} con ${daysOverdue} días de atraso desde el ${invoice.dueDate}.\n\nLes solicitamos prioridad inmediata para liquidar el saldo o acordar un plan de pago el día de hoy.\n\nAtentamente,\nDepartamento de Cobranza · CotizaFlow CRM`;
      break;
    }
  }

  const whatsappUrl = `https://wa.me/${whatsappPhone}?text=${encodeURIComponent(whatsappMessage)}`;

  return {
    stage,
    daysOverdue,
    urgencyRank: urgencyRankForStage(stage),
    balanceCents,
    whatsappPhone,
    whatsappMessage,
    whatsappUrl,
    emailSubject,
    emailBody,
  };
}
