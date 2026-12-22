# CotizaFlow CRM

[![CI](https://github.com/vejjeto/cotizaflow-crm/actions/workflows/ci.yml/badge.svg)](https://github.com/vejjeto/cotizaflow-crm/actions/workflows/ci.yml)

![Vista previa de CotizaFlow CRM en modo oscuro](./docs/preview.png)

**CotizaFlow CRM** es un Micro-SaaS comercial enfocado en talleres automotrices, contratistas, agencias y freelancers que necesitan **cotizar en 20 segundos, cerrar con firma en lienzo HTML5 en 1 clic, convertir cotizaciones aprobadas en facturas atómicamente, exportar PDF vectoriales y cobrar saldos vencidos por WhatsApp sin fricción.**

---

## Arquitectura y Flujo de Dominio

```mermaid
flowchart LR
  A[Constructor Rápido\nCatálogo + Centavos Exactos] -->|POST /api/quotes| B[(SQLite WAL\nnode:sqlite + Drizzle)]
  B --> C[Vista Pública /q/:token\nRegistra viewed_at]
  C -->|Firma Canvas HTML5\nPOST /api/quotes/:token/approve| B
  B -->|PDF Vectorial\nGET /api/quotes/:id/pdf| D[@react-pdf/renderer]
  B -->|BEGIN IMMEDIATE 1:1\nPOST /api/quotes/:id/convert| E[Facturas & Abonos\nGuardia 409 / 422]
  E -->|Escalamiento 3d / 7d / 15d\nPOST /api/invoices/:id/chase| F[Cobrador WhatsApp\nwa.me + Email]
  B --> G[Observabilidad\n/api/health · /api/ready · /api/metrics]
```

---

## Decisiones de Arquitectura (ADRs)

### ADR-01: Aritmética entera en centavos y puntos base (`bps`)
- **Decisión:** Todos los importes (`unit_price_cents`, `subtotal_cents`, `total_cents`, `paid_cents`, `amount_cents`) se almacenan como enteros (`INTEGER`) y los porcentajes de descuento/impuesto como puntos base (`0..10000`, ej. `1600 = 16%`) con redondeo entero half-up.
- **Motivo:** Elimina por completo la deriva de punto flotante IEEE-754 en subtotales, descuentos, impuestos y validación exacta de sobrepagos (`422 OVERPAYMENT_NOT_ALLOWED`).

### ADR-02: Conversión atómica e idempotente 1-a-1 con `BEGIN IMMEDIATE` + `UNIQUE(quote_id)`
- **Decisión:** `convertQuoteToInvoice` ejecuta una transacción SQLite `BEGIN IMMEDIATE` que valida estado `approved`, verifica ausencia de factura previa e inserta la factura con restricción `UNIQUE` en `invoices.quote_id`.
- **Motivo:** Garantiza que clics duplicados o peticiones concurrentes jamás generen facturas duplicadas, respondiendo siempre `409 Conflict` en formato RFC 7807 (`application/problem+json`).

### ADR-03: SQLite embebido (`node:sqlite` en modo WAL) con validación fail-fast
- **Decisión:** Uso de `node:sqlite` (`DatabaseSync`) en modo `WAL` sobre volumen persistente (`file:./data/cotizaflow.db`) conectado vía `drizzle-orm/sqlite-proxy`, rechazando explícitamente URLs `postgres://` al arranque.
- **Motivo:** Despliegue ultra-simple en un solo contenedor Docker/Fly/Render con latencia sub-milisegundo, cero servicios externos requeridos y backups atómicos por archivo.

---

## Arranque en 3 Pasos

```bash
# 1. Instalar dependencias y preparar base de datos SQLite WAL con datos demo
pnpm install && pnpm db:migrate && pnpm db:seed

# 2. Ejecutar verificación completa (lint, tipos, pruebas unitarias y build)
pnpm lint && pnpm typecheck && pnpm test && pnpm build

# 3. Levantar la aplicación en el puerto 3013 (sin login wall)
pnpm start
```

Rutas principales:
- Dashboard CRM: `http://localhost:3013/demo` (y `/`)
- Vista pública de firma cliente lista para probar: `http://localhost:3013/q/demo-quote-01`
- Documentación OpenAPI interactiva: `http://localhost:3013/api/docs`

---

## Observabilidad y Contratos

| Endpoint | Propósito | Formato |
| --- | --- | --- |
| `GET /api/health` | Liveness probe del proceso Next.js | JSON + `x-request-id` |
| `GET /api/ready` | Readiness probe verificando `SELECT 1` en SQLite WAL | JSON (`200` / `503 RFC 7807`) |
| `GET /api/metrics` | Métricas Prometheus (`cotizaflow_db_ready`, `cotizaflow_quotes_total`, `cotizaflow_invoices_total`, `cotizaflow_overdue_cents`) | `text/plain; version=0.0.4` |
| `GET /api/openapi.json` | Especificación OpenAPI 3.1 completa | `application/json` |
| `GET /api/docs` | Referencia HTML autocontenida (compatible con CSP estricto) | `text/html` |

Todos los errores de API responden en formato **RFC 7807** (`Content-Type: application/problem+json`) con `code`, `detail` y `requestId`, y los logs estructurados con `pino` redactan automáticamente secretos/tokens.

---

## Trade-offs Honestos: Escala 100 → 100k Usuarios

| Dimensión | Diseño actual (100 – 5k PyMEs/cuentas locales) | Qué cambiar hacia 100k cuentas concurrentes |
| --- | --- | --- |
| **Persistencia** | SQLite WAL en nodo único (`node:sqlite`, lecturas concurrentes, 1 escritor a la vez) | Migrar capa `src/db` a PostgreSQL multi-tenant con `row-level security` y réplicas de lectura. |
| **Firmas Canvas** | Data URL almacenado en columna `signature_data_url` (límite 500 KB) | Subir firmas PNG a Object Storage (S3/R2) con hash SHA-256 + sello de tiempo RFC 3161. |
| **Cobrador WhatsApp** | Generación determinista de enlace `wa.me` + registro manual de envío (`chase_count`) | Cola asíncrona (BullMQ/Temporal) + WhatsApp Business Cloud API + webhooks de entrega/lectura. |
| **Generación PDF** | Render síncrono en memoria con `@react-pdf/renderer` por petición | Cachear PDF por `(quote_id, updated_at)` en CDN/S3 y renderizar documentos masivos en workers. |
| **Auth / Multi-tenant** | Modo demo comercial sin login wall para evaluación inmediata | Añadir OAuth/Passkeys + aislamiento `organization_id` en cada tabla y firma HMAC en enlaces públicos. |
