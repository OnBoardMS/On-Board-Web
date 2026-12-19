// components/MaintenanceScreen.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Mail, Phone, Facebook, Instagram, MessageCircle, Globe, ChevronDown } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { currentYearNashville } from "@/utils/formatDate";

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

// Estilos propios de la pantalla: entrada escalonada, menú de idioma y vídeo de fondo.
const STYLES = `
  .mnt { --mnt-ease: cubic-bezier(0.23, 1, 0.32, 1); }

  .mnt-in { animation: mnt-in 900ms var(--mnt-ease) both; }
  .mnt-line { display: block; overflow: hidden; padding-bottom: 0.08em; margin-bottom: -0.08em; }
  .mnt-rise { display: block; animation: mnt-rise 1000ms var(--mnt-ease) both; }

  @keyframes mnt-in { from { opacity: 0; transform: translateY(12px); } }
  @keyframes mnt-rise { from { transform: translateY(105%); } }

  .mnt-video { opacity: 0; transition: opacity 1400ms var(--mnt-ease); }
  .mnt-video[data-ready="true"] { opacity: 0.4; }

  .mnt-menu {
    transform-origin: top right;
    transition: opacity 180ms var(--mnt-ease), transform 180ms var(--mnt-ease), visibility 0s linear 180ms;
  }
  .mnt-menu[data-open="false"] { opacity: 0; transform: scale(0.95) translateY(-4px); visibility: hidden; }
  .mnt-menu[data-open="true"] { opacity: 1; transform: none; visibility: visible; transition-delay: 0s; }

  .mnt-press { transition: transform 160ms var(--mnt-ease), color 200ms ease, border-color 200ms ease, background-color 200ms ease; }
  .mnt-press:active { transform: scale(0.97); }

  .mnt-row-icon { transition: transform 240ms var(--mnt-ease), color 200ms ease; }
  @media (hover: hover) and (pointer: fine) {
    .mnt-row:hover .mnt-row-icon { transform: translateX(3px); color: #5A8DBF; }
  }

  .mnt :focus-visible { outline: 2px solid #5A8DBF; outline-offset: 3px; border-radius: 6px; }

  @media (prefers-reduced-motion: reduce) {
    .mnt-in, .mnt-rise { animation-name: mnt-fade; }
    .mnt-menu { transform: none !important; }
    @keyframes mnt-fade { from { opacity: 0; } }
  }
`;

export default function MaintenanceScreen({ message }: { message: string }) {
  const { language, setLanguage } = useLanguage();
  const c = COPY[language];
  const trimmed = (message || "").trim();
  const text = !trimmed || DEFAULT_MESSAGES.includes(trimmed) ? c.defaultMessage : trimmed;

  // Selector de idioma (mismo diseño que el de la landing)
  const [langMenu, setLangMenu] = useState(false);
  const langRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!langMenu) return;
    const onPointer = (e: PointerEvent) => {
      if (langRef.current && !langRef.current.contains(e.target as Node)) setLangMenu(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLangMenu(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [langMenu]);

  const chooseLanguage = (l: "es" | "en") => {
    setLanguage(l);
    setLangMenu(false);
  };

  // Vídeo del Hero de fondo: se carga solo la versión que corresponde al dispositivo
  // y queda en pausa (primer fotograma) si el usuario prefiere menos movimiento.
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoSrc, setVideoSrc] = useState<string | null>(null);
  const [videoReady, setVideoReady] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 768px)").matches;
    setReduceMotion(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    setVideoSrc(desktop ? "/videos/hero-pc.mp4" : "/videos/hero-movil.mp4");
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !videoSrc || reduceMotion) return;
    video.play().catch(() => {});
  }, [videoSrc, reduceMotion]);

  const row =
    "mnt-row mnt-press group flex min-h-[3rem] items-center gap-4 py-2.5 sm:min-h-[3.25rem] sm:py-3 text-[0.95rem] text-gray-300 hover:text-brand-cream";
  const social =
    "mnt-press flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-white/[0.02] text-gray-400 hover:border-blue-500/40 hover:bg-blue-500/10 hover:text-blue-400";

  return (
    <main
      role="status"
      aria-live="polite"
      aria-label={c.badge}
      className="mnt fixed inset-0 z-[9999] overflow-y-auto bg-[#0a0f18] font-sans text-ink"
    >
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />

      {/* Fondo: el mismo vídeo y tratamiento azul del Hero de la landing, más oscuro */}
      <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
        {videoSrc && (
          <video
            ref={videoRef}
            key={videoSrc}
            src={videoSrc}
            muted
            loop
            playsInline
            preload={reduceMotion ? "metadata" : "auto"}
            onLoadedData={() => setVideoReady(true)}
            data-ready={videoReady}
            className="mnt-video absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-blue-900/60 mix-blend-multiply" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0f18] via-[#0a0f18]/75 to-[#0a0f18]/30" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#0a0f18]/80 via-[#0a0f18]/30 to-transparent" />
      </div>

      <div className="relative flex min-h-full flex-col">
        {/* Barra superior: igual que el Navbar de la landing */}
        <header className="mnt-in">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:h-20 sm:px-8 lg:px-10">
            <div className="relative h-8 w-32 sm:h-10 sm:w-40">
              <Image src="/img/logo-circular.svg" alt="On Board" fill priority className="object-contain object-left" />
            </div>

            <div ref={langRef} className="relative">
              <button
                type="button"
                onClick={() => setLangMenu(!langMenu)}
                aria-haspopup="menu"
                aria-expanded={langMenu}
                className="mnt-press flex items-center gap-2 text-sm font-medium text-gray-400 hover:text-brand-cream border border-white/10 bg-white/[0.03] px-3 py-1.5 rounded-full"
              >
                <Globe className="h-4 w-4" />
                <span className="uppercase">{language === "es" ? "ES" : "EN"}</span>
                <ChevronDown className={`h-3 w-3 transition-transform ${langMenu ? "rotate-180" : ""}`} />
              </button>

              <div
                role="menu"
                data-open={langMenu}
                className="mnt-menu absolute right-0 top-full mt-3 w-32 overflow-hidden rounded-xl border border-white/10 bg-[#070a12] shadow-xl backdrop-blur-xl z-[100]"
              >
                <button
                  type="button"
                  role="menuitem"
                  tabIndex={langMenu ? 0 : -1}
                  onClick={() => chooseLanguage("es")}
                  className={`w-full px-4 py-3 text-left text-sm hover:bg-white/5 transition-colors ${language === "es" ? "text-blue-500 font-medium" : "text-gray-400"}`}
                >
                  Español
                </button>
                <button
                  type="button"
                  role="menuitem"
                  tabIndex={langMenu ? 0 : -1}
                  onClick={() => chooseLanguage("en")}
                  className={`w-full px-4 py-3 text-left text-sm hover:bg-white/5 transition-colors ${language === "en" ? "text-blue-500 font-medium" : "text-gray-400"}`}
                >
                  English
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Contenido */}
        <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col justify-end px-5 pb-6 pt-8 sm:px-8 sm:pb-14 sm:pt-16 lg:px-10">
          <div className="grid gap-10 sm:gap-14 lg:grid-cols-12 lg:items-end lg:gap-10">
            <div className="lg:col-span-7">
              <h1 className="font-display text-[clamp(2.9rem,8.2vw,6rem)] font-bold leading-[1.02] tracking-[-0.035em] text-brand-cream">
                <span className="mnt-line">
                  <span className="mnt-rise" style={{ animationDelay: "120ms" }}>{c.title1}</span>
                </span>
                <span className="mnt-line">
                  <span className="mnt-rise text-blue-400" style={{ animationDelay: "200ms" }}>{c.title2}</span>
                </span>
              </h1>

              <p
                className="mnt-in mt-5 sm:mt-7 max-w-[40ch] text-lg leading-relaxed text-gray-300 sm:text-xl text-pretty"
                style={{ animationDelay: "340ms" }}
              >
                {text}
              </p>
            </div>

            <section
              aria-labelledby="mnt-contact"
              className="mnt-in lg:col-span-5 lg:col-start-8 xl:col-span-4 xl:col-start-9"
              style={{ animationDelay: "460ms" }}
            >
              <h2 id="mnt-contact" className="font-display text-lg font-semibold text-brand-cream">
                {c.urgent}
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-gray-400">{c.urgentSub}</p>

              <ul className="mt-5 divide-y divide-white/[0.08] border-y border-white/[0.08]">
                <li>
                  <a href={`tel:${PHONE_TEL}`} className={row}>
                    <Phone className="mnt-row-icon h-4 w-4 shrink-0 text-blue-400/80" strokeWidth={1.75} />
                    <span className="tabular-nums">{PHONE_LABEL}</span>
                  </a>
                </li>
                <li>
                  <a
                    href={`https://wa.me/${PHONE_TEL.replace("+", "")}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={row}
                  >
                    <MessageCircle className="mnt-row-icon h-4 w-4 shrink-0 text-blue-400/80" strokeWidth={1.75} />
                    {c.whatsapp}
                  </a>
                </li>
                <li>
                  <a href={`mailto:${EMAIL}`} className={row}>
                    <Mail className="mnt-row-icon h-4 w-4 shrink-0 text-blue-400/80" strokeWidth={1.75} />
                    <span className="min-w-0 [overflow-wrap:anywhere]">{EMAIL}</span>
                  </a>
                </li>
              </ul>

              <div className="mt-5 flex items-center justify-between">
                <span className="text-sm text-gray-400">{c.follow}</span>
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
          </div>

          {/* Pie */}
          <footer
            className="mnt-in mt-10 flex flex-col gap-1.5 border-t border-white/[0.06] pt-6 text-[0.75rem] text-gray-500 sm:mt-20 sm:flex-row sm:items-center sm:justify-between"
            style={{ animationDelay: "560ms" }}
          >
            <p>{c.auto}</p>
            <p>
              © {currentYearNashville()} On Board Marketing Solutions. {c.rights}
            </p>
          </footer>
        </div>
      </div>
    </main>
  );
}
