// components/MaintenanceScreen.tsx
"use client";

import Image from "next/image";
import { Mail, Phone, Facebook, Instagram, MessageCircle } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";

const COPY = {
  es: {
    badge: "Mantenimiento programado",
    title1: "Estamos mejorando",
    title2: "para ti.",
    defaultMessage: "Estamos en mantenimiento. Volvemos pronto.",
    auto: "Esta página se actualiza sola cuando volvamos.",
    urgent: "¿Necesitas algo urgente?",
    urgentSub: "Nuestro equipo sigue disponible por estos canales.",
    whatsapp: "WhatsApp",
    follow: "Síguenos",
    rights: "Todos los derechos reservados.",
  },
  en: {
    badge: "Scheduled maintenance",
    title1: "We're upgrading",
    title2: "for you.",
    defaultMessage: "We're under maintenance. We'll be back soon.",
    auto: "This page refreshes by itself when we're back.",
    urgent: "Need something urgent?",
    urgentSub: "Our team is still available through these channels.",
    whatsapp: "WhatsApp",
    follow: "Follow us",
    rights: "All rights reserved.",
  },
} as const;

// Mensajes por defecto guardados en la base: se muestran traducidos al idioma elegido.
// Si el administrador escribe un mensaje propio, se muestra tal cual.
const DEFAULT_MESSAGES = [
  "Estamos en mantenimiento. Volvemos pronto.",
  "Estamos en mantenimiento.",
];

const PHONE_TEL = "+16156094031";
const PHONE_LABEL = "+1 (615) 609-4031";
const EMAIL = "info@onboardmarketingsolutions.com";

export default function MaintenanceScreen({ message }: { message: string }) {
  const { language, setLanguage } = useLanguage();
  const c = COPY[language];
  const trimmed = (message || "").trim();
  const text = !trimmed || DEFAULT_MESSAGES.includes(trimmed) ? c.defaultMessage : trimmed;

  const chip =
    "group flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-gray-300 backdrop-blur transition-all duration-300 hover:border-blue-500/40 hover:bg-blue-500/10 hover:text-brand-cream";
  const social =
    "flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.03] text-gray-400 transition-all duration-300 hover:border-blue-500/40 hover:bg-blue-500/10 hover:text-blue-400";

  return (
    <main
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[9999] overflow-y-auto bg-[#070a12] font-sans text-ink"
    >
      <style>{`
        @keyframes mnt-slide { 0% { transform: translateX(-120%); } 100% { transform: translateX(320%); } }
        @keyframes mnt-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-10px); } }
        @keyframes mnt-ping { 0% { transform: scale(1); opacity: .7; } 80%, 100% { transform: scale(2.6); opacity: 0; } }
      `}</style>

      {/* Fondo: cuadrícula + resplandores de marca */}
      <div aria-hidden className="pointer-events-none absolute inset-0">
        <div
          className="grid-mask absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              "linear-gradient(rgba(90,141,191,0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(90,141,191,0.14) 1px, transparent 1px)",
            backgroundSize: "56px 56px",
          }}
        />
        <div className="absolute left-1/2 top-[-12%] h-[520px] w-[520px] -translate-x-1/2 rounded-full bg-blue-500/25 blur-[140px] animate-pulse-glow" />
        <div className="absolute bottom-[-18%] right-[-8%] h-[420px] w-[420px] rounded-full bg-blue-400/10 blur-[130px] animate-pulse-glow" />
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-[#070a12]" />
      </div>

      {/* Selector de idioma */}
      <div className="absolute right-4 top-4 z-10 flex items-center rounded-full border border-white/10 bg-white/[0.04] p-1 backdrop-blur sm:right-8 sm:top-8">
        {(["es", "en"] as const).map((l) => (
          <button
            key={l}
            type="button"
            onClick={() => setLanguage(l)}
            aria-pressed={language === l}
            className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider transition-colors ${
              language === l ? "bg-blue-600 text-white" : "text-gray-400 hover:text-brand-cream"
            }`}
          >
            {l}
          </button>
        ))}
      </div>

      <div className="relative z-[1] mx-auto flex min-h-full w-full max-w-3xl flex-col items-center px-6 pb-14 pt-24 text-center sm:py-20">
        {/* Logo */}
        <div className="relative mb-8 h-16 w-44 sm:mb-10 sm:h-20 sm:w-56" style={{ animation: "mnt-float 6s ease-in-out infinite" }}>
          <Image src="/img/logo-principal.svg" alt="On Board" fill priority className="object-contain" />
        </div>

        {/* Estado */}
        <div className="mb-7 inline-flex items-center gap-2.5 rounded-full border border-blue-500/30 bg-blue-500/10 px-4 py-1.5 text-[0.7rem] font-semibold uppercase tracking-[0.2em] text-blue-400">
          <span className="relative flex h-2 w-2">
            <span className="absolute inset-0 rounded-full bg-blue-400" style={{ animation: "mnt-ping 1.8s ease-out infinite" }} />
            <span className="relative h-2 w-2 rounded-full bg-blue-400" />
          </span>
          {c.badge}
        </div>

        {/* Título */}
        <h1 className="font-display text-[clamp(2.4rem,6.5vw,4.4rem)] font-bold leading-[1.08] tracking-tight text-brand-cream text-balance">
          {c.title1} <br />
          <span className="text-blue-500">{c.title2}</span>
        </h1>

        <p className="mt-6 max-w-xl text-base leading-relaxed text-gray-400 sm:text-lg text-pretty">{text}</p>

        {/* Barra de progreso indeterminada */}
        <div className="mt-10 h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-white/[0.07]">
          <div
            className="h-full w-1/3 rounded-full bg-gradient-to-r from-blue-600 via-blue-400 to-blue-600"
            style={{ animation: "mnt-slide 1.9s cubic-bezier(0.45,0,0.25,1) infinite" }}
          />
        </div>
        <p className="mt-4 text-xs text-gray-500">{c.auto}</p>

        {/* Contacto */}
        <section className="mt-12 w-full max-w-xl rounded-3xl border border-white/[0.08] bg-white/[0.02] p-6 text-left backdrop-blur sm:p-8">
          <h2 className="font-display text-lg font-semibold text-brand-cream">{c.urgent}</h2>
          <p className="mt-1 text-sm text-gray-500">{c.urgentSub}</p>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <a href={`tel:${PHONE_TEL}`} className={chip}>
              <Phone className="h-4 w-4 text-blue-400" strokeWidth={1.75} />
              {PHONE_LABEL}
            </a>
            <a
              href={`https://wa.me/${PHONE_TEL.replace("+", "")}`}
              target="_blank"
              rel="noopener noreferrer"
              className={chip}
            >
              <MessageCircle className="h-4 w-4 text-blue-400" strokeWidth={1.75} />
              {c.whatsapp}
            </a>
            <a href={`mailto:${EMAIL}`} className={`${chip} sm:col-span-2`}>
              <Mail className="h-4 w-4 shrink-0 text-blue-400" strokeWidth={1.75} />
              <span className="truncate">{EMAIL}</span>
            </a>
          </div>

          <div className="mt-6 flex items-center justify-between border-t border-white/[0.07] pt-5">
            <span className="text-[0.65rem] font-medium uppercase tracking-[0.18em] text-gray-500">{c.follow}</span>
            <div className="flex items-center gap-3">
              <a href="https://www.facebook.com/onboardteam" target="_blank" rel="noopener noreferrer" aria-label="Facebook" className={social}>
                <Facebook className="h-4 w-4" strokeWidth={1.75} />
              </a>
              <a href="https://www.instagram.com/onboardteam/" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className={social}>
                <Instagram className="h-4 w-4" strokeWidth={1.75} />
              </a>
            </div>
          </div>
        </section>

        <p className="mt-10 text-[0.7rem] text-gray-600">
          © {new Date().getFullYear()} On Board Marketing Solutions. {c.rights}
        </p>
      </div>
    </main>
  );
}