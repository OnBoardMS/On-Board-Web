// components/AppUpdater.tsx
// La app instalada (pantalla de inicio) y las pestañas que quedan abiertas no se recargan solas:
// el celular las congela y al volver siguen con el código viejo. Al volver al panel se pregunta
// qué versión está publicada; si es otra, se recarga. Si hay una ventana abierta o un texto a medio
// escribir, en vez de recargar se muestra un aviso con el botón "Actualizar".
"use client";

import { useCallback, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useResyncOnResume } from "@/hooks/useResyncOnResume";
import { usePanelT } from "@/hooks/usePanelT";

const CURRENT = process.env.NEXT_PUBLIC_BUILD_ID || "dev";

/** Recargar ahora no haría perder nada: no hay ventanas abiertas ni textos a medio escribir. */
function safeToReload() {
  if (document.querySelector(".panel-overlay")) return false;
  const fields = Array.from(document.querySelectorAll<HTMLTextAreaElement>("textarea"));
  return !fields.some((f) => f.value.trim() !== "");
}

export default function AppUpdater() {
  const [pending, setPending] = useState(false);
  const { t } = usePanelT();

  const check = useCallback(async () => {
    if (CURRENT === "dev") return; // en local no aplica
    try {
      const res = await fetch("/api/app-version", { cache: "no-store" });
      if (!res.ok) return;
      const { version } = await res.json();
      if (!version || version === "dev" || version === CURRENT) return;
      // Una sola recarga automática por versión: si tras recargar sigue la vieja
      // (p. ej. mientras termina de publicarse), se muestra el aviso en vez de recargar sin fin
      const key = "onboard-reloaded-for";
      if (safeToReload() && sessionStorage.getItem(key) !== version) {
        sessionStorage.setItem(key, version);
        window.location.reload();
      } else {
        setPending(true);
      }
    } catch {
      // sin internet: se vuelve a revisar al recuperar la conexión
    }
  }, []);

  useResyncOnResume(check);

  if (!pending) return null;

  return (
    <div role="status" className="fixed inset-x-4 top-3 z-[90] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-panel-raised/95 px-4 py-3 shadow-pop ring-1 ring-panel-line2 backdrop-blur-xl animate-pop-in">
      <RefreshCw className="h-4 w-4 shrink-0 text-blue-400" />
      <p className="flex-1 text-sm text-brand-cream">{t.common.newVersion}</p>
      <button onClick={() => window.location.reload()} className="panel-btn-primary px-3.5 py-2 text-sm">
        {t.common.update}
      </button>
    </div>
  );
}
