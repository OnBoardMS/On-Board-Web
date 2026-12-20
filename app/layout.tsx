// app/layout.tsx
import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Inter } from "next/font/google";
import "./globals.css";
import Preloader from "@/components/Preloader";
import { LanguageProvider } from "@/components/LanguageContext";
import { Analytics } from '@vercel/analytics/next';
import { ReactNode } from "react";
import DevErrorLogger from "@/components/DevErrorLogger";
import PageViewTracker from "@/components/PageViewTracker";

const display = Plus_Jakarta_Sans({ subsets: ["latin"], display: "swap", variable: "--font-display", weight: ["400", "500", "600", "700", "800"] });
const sans = Inter({ subsets: ["latin"], display: "swap", variable: "--font-sans" });

export const metadata: Metadata = {
  title: "On Board - Marketing Solutions",
  description: "Agencia boutique de marketing digital, branding y producción audiovisual.",
  // Nombre al agregar el panel a la pantalla de inicio del iPhone (el ícono es app/apple-icon.png)
  appleWebApp: { capable: true, title: "On Board" },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className={`${display.variable} ${sans.variable}`}>
      <body className="min-h-screen bg-background font-sans text-ink antialiased">
        <LanguageProvider>
          <Preloader />
          <DevErrorLogger />
          <PageViewTracker />
          {children}
        </LanguageProvider>
        <Analytics />
      </body>
    </html>
  );
}