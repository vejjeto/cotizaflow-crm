import { getRequestId } from "@/lib/logger";

export const dynamic = "force-dynamic";

const DOCS_HTML = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>CotizaFlow CRM · API Docs</title>
  <style>
    body { font-family: ui-sans-serif, system-ui, sans-serif; background: #09090b; color: #f4f4f5; margin: 0; padding: 32px 20px; }
    main { max-width: 860px; margin: 0 auto; }
    h1 { font-size: 1.5rem; margin-bottom: 6px; }
    p { color: #a1a1aa; margin-top: 0; }
    a { color: #818cf8; }
    .card { border: 1px solid #27272a; background: #18181b; border-radius: 12px; padding: 14px 16px; margin-bottom: 10px; }
    .method { display: inline-block; font-family: ui-monospace, monospace; font-size: 12px; font-weight: 700; padding: 2px 8px; border-radius: 6px; margin-right: 8px; }
    .GET { background: #064e3b; color: #6ee7b7; }
    .POST { background: #312e81; color: #c7d2fe; }
    code { font-family: ui-monospace, monospace; color: #e4e4e7; }
    .desc { color: #a1a1aa; font-size: 13px; margin-top: 6px; }
  </style>
</head>
<body>
  <main>
    <h1>CotizaFlow CRM · OpenAPI 3.1 Reference</h1>
    <p>Especificación JSON: <a href="/api/openapi.json">/api/openapi.json</a> · <a href="/demo">Volver al Dashboard</a></p>
    <div id="endpoints">Cargando endpoints...</div>
  </main>
  <script>
    fetch('/api/openapi.json')
      .then(r => r.json())
      .then(spec => {
        const root = document.getElementById('endpoints');
        root.innerHTML = '';
        for (const [path, ops] of Object.entries(spec.paths)) {
          for (const [method, info] of Object.entries(ops)) {
            const card = document.createElement('div');
            card.className = 'card';
            const upper = method.toUpperCase();
            card.innerHTML = '<span class="method ' + upper + '">' + upper + '</span><code>' + path + '</code><div class="desc">' + (info.summary || '') + '</div>';
            root.appendChild(card);
          }
        }
      });
  </script>
</body>
</html>`;

export async function GET(request: Request) {
  const requestId = getRequestId(request);
  return new Response(DOCS_HTML, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "x-request-id": requestId,
    },
  });
}
