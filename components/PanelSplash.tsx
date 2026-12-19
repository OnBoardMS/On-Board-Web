// components/PanelSplash.tsx
// Pantalla de carga que cubre todo el panel (barra lateral incluida) hasta que hay datos para mostrar.
// Mismo logo y fondo que el preloader de la web: el logo titila mientras carga y, al terminar,
// logo y fondo se desvanecen juntos para revelar la página.
"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Image from "next/image";
import { useSession } from "@/components/SessionProvider";
import { usePanelT } from "@/hooks/usePanelT";

const BLINK_MS = 1600; // un ciclo del titileo (globals.css: panel-splash-blink)
const FADE_MS = 700;   // salida (globals.css: .panel-splash)

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export default function PanelSplash({ show = true }: { show?: boolean }) {
  const { t } = usePanelT();
  const [mounted, setMounted] = useState(show);
  const [leaving, setLeaving] = useState(false);
  const logoRef = useRef<HTMLDivElement>(null);

  // Si hay dos pantallas de carga una encima de otra (sesión y Dashboard), titilan al mismo
  // ritmo: así cuando se va la de arriba no se nota el cambio.
  useIsoLayoutEffect(() => {
    if (logoRef.current) logoRef.current.style.animationDelay = `-${Math.round(performance.now() % BLINK_MS)}ms`;
  }, [mounted]);

  useEffect(() => {
    if (show) { setMounted(true); setLeaving(false); return; }
    setLeaving(true);
    const timer = setTimeout(() => setMounted(false), FADE_MS);
    return () => clearTimeout(timer);
  }, [show]);

  if (!mounted) return null;

  return (
    <div
      className={`panel-splash fixed inset-0 z-[80] flex items-center justify-center bg-[#070a12] ${leaving ? "is-leaving" : ""}`}
      role="status"
      aria-label={t.common.loading}
      aria-busy={!leaving}
    >
      <div ref={logoRef} className="panel-splash-logo relative w-56 h-28 sm:w-72 sm:h-36">
        <Image src="/img/logo-secundario.svg" alt="On Board Logo" fill className="object-contain" priority />
      </div>
    </div>
  );
}

/** Mientras se carga la sesión y el perfil (rol, nombre), no se muestra el panel a medias. */
export function SessionSplash() {
  const { loading } = useSession();
  return <PanelSplash show={loading} />;
}
