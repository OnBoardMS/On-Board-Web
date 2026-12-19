// components/PanelSplash.tsx
// Pantalla de carga que cubre todo el panel (barra lateral incluida) hasta que hay datos para mostrar.
"use client";

import Image from "next/image";
import { Loader2 } from "lucide-react";
import { useSession } from "@/components/SessionProvider";
import { usePanelT } from "@/hooks/usePanelT";

export default function PanelSplash() {
  const { t } = usePanelT();
  return (
    <div className="fixed inset-0 z-[80] flex flex-col items-center justify-center gap-6 bg-panel-bg" role="status" aria-label={t.common.loading}>
      <div className="relative h-16 w-40">
        <Image src="/img/logo-principal.svg" alt="On Board Logo" fill className="object-contain" priority />
      </div>
      <Loader2 className="h-6 w-6 text-blue-400 animate-spin" strokeWidth={1.8} />
    </div>
  );
}

/** Mientras se carga la sesión y el perfil (rol, nombre), no se muestra el panel a medias. */
export function SessionSplash() {
  const { loading } = useSession();
  return loading ? <PanelSplash /> : null;
}
