import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "CrediGest — Gestión de Créditos Personales",
  description: "Plataforma mobile-first para solicitar, aprobar y gestionar créditos personales con cálculo de cuotas y mora automática.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body className="bg-slate-100 text-slate-900 antialiased">{children}</body>
    </html>
  );
}
