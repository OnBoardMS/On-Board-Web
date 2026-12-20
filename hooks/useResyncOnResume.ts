// hooks/useResyncOnResume.ts
// Cuando la pestaña queda en segundo plano (o el celular se bloquea), el navegador congela la
// página y corta la conexión en vivo: los cambios que llegan mientras tanto se pierden.
// Este hook vuelve a pedir los datos al regresar a la página o al recuperar internet.
"use client";

import { useEffect, useRef } from "react";

export function useResyncOnResume(resync: () => void, enabled = true) {
  const resyncRef = useRef(resync);
  resyncRef.current = resync;

  useEffect(() => {
    if (!enabled) return;
    let last = 0;
    // Varias señales llegan juntas al volver (visible + focus): una sola recarga
    const run = () => {
      const now = Date.now();
      if (now - last < 1500) return;
      last = now;
      resyncRef.current();
    };
    const onVisible = () => { if (document.visibilityState === "visible") run(); };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", run);
    window.addEventListener("online", run);
    window.addEventListener("pageshow", run);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", run);
      window.removeEventListener("online", run);
      window.removeEventListener("pageshow", run);
    };
  }, [enabled]);
}
