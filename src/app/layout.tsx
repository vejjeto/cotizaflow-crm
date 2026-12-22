import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "CotizaFlow CRM · Cotizaciones, Firma Digital y Cobranza",
  description:
    "Constructor rápido de cotizaciones, firma en lienzo 1-clic, conversión atómica a factura, PDF vectorial y cobrador automático por WhatsApp.",
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('cotizaflow-theme');var d=t?t==='dark':true;document.documentElement.classList.toggle('dark',d);}catch(e){document.documentElement.classList.add('dark');}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className="dark" suppressHydrationWarning>
      <head>
        <script
          // biome-ignore lint/security/noDangerouslySetInnerHtml: static zero-FOUC dark-mode-first bootstrap script
          dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }}
        />
      </head>
      <body className="min-h-screen bg-zinc-50 text-zinc-900 antialiased dark:bg-[#09090b] dark:text-zinc-100">
        {children}
      </body>
    </html>
  );
}
