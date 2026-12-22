import { DomainError } from "@/core/workflow";
import { logger } from "@/lib/logger";
import { problemResponse } from "@/lib/problem-details";
import type { NextResponse } from "next/server";
import { ZodError } from "zod";

export async function parseJsonBody(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw new DomainError({
      status: 400,
      code: "INVALID_JSON",
      title: "Cuerpo JSON inválido",
      detail: "El cuerpo de la solicitud no es JSON válido.",
    });
  }
}

export function handleRouteError(
  error: unknown,
  requestId: string,
  instance: string,
): NextResponse {
  if (error instanceof DomainError) {
    return problemResponse({
      status: error.status,
      title: error.title,
      detail: error.message,
      code: error.code,
      requestId,
      instance,
    });
  }

  if (error instanceof ZodError) {
    return problemResponse({
      status: 400,
      title: "Error de validación",
      detail: "Uno o más campos de la solicitud son inválidos.",
      code: "VALIDATION_ERROR",
      requestId,
      instance,
      errors: error.flatten(),
    });
  }

  logger.error({ err: error, requestId, instance }, "Unhandled API error");
  return problemResponse({
    status: 500,
    title: "Error interno del servidor",
    detail: "Ocurrió un error inesperado procesando la solicitud.",
    code: "INTERNAL_ERROR",
    requestId,
    instance,
  });
}
