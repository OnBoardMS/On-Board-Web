// hooks/useRealtimeRefetch.ts
"use client";
import { useEffect, useRef } from "react";
import { createClient } from "@/utils/supabase/client";
import { uid } from "@/utils/uid";

type Source = {
  table: string;
  event?: "INSERT" | "UPDATE" | "DELETE" | "*";
  filter?: string; // ej: "id=eq.123"
};

/** Evento de Realtime: eventType, new (fila nueva) y old (en DELETE trae al menos el id). */
export type RealtimeChange = {
  eventType: "INSERT" | "UPDATE" | "DELETE";
  new: Record<string, any>;
  old: Record<string, any>;
  table: string;
};

/**
 * Se suscribe a cambios de una o varias tablas y llama a `onChange` con el evento.
 *
 * - debounceMs = 250 (por defecto): agrupa ráfagas y llama una sola vez. Ideal para
 *   "recargar toda la lista".
 * - debounceMs = 0: llama de inmediato por CADA evento. Ideal para actualizar solo
 *   la fila que cambió (más rápido).
 * - Siempre usa la versión más reciente de `onChange` (sin datos viejos).
 *
 * Ejemplos:
 *   useRealtimeRefetch("jobs", [{ table: "jobs" }], () => fetchJobs(false));
 *   useRealtimeRefetch("jobs", [{ table: "jobs" }], (c) => syncRow(c), 0);
 */
export function useRealtimeRefetch(
  name: string,
  sources: Source[],
  onChange: (change: RealtimeChange) => void,
  debounceMs = 250
) {
  const callbackRef = useRef(onChange);
  callbackRef.current = onChange;

  const sourcesKey = JSON.stringify(sources);

  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const trigger = (payload: any) => {
      const change: RealtimeChange = {
        eventType: payload.eventType,
        new: payload.new ?? {},
        old: payload.old ?? {},
        table: payload.table,
      };
      if (debounceMs <= 0) {
        callbackRef.current(change);
        return;
      }
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => callbackRef.current(change), debounceMs);
    };

    let channel = supabase.channel(`${name}-${uid()}`);
    (JSON.parse(sourcesKey) as Source[]).forEach((s) => {
      channel = channel.on(
        "postgres_changes",
        {
          event: s.event ?? "*",
          schema: "public",
          table: s.table,
          ...(s.filter ? { filter: s.filter } : {}),
        } as any,
        trigger
      );
    });
    channel.subscribe();

    return () => {
      if (timer) clearTimeout(timer);
      supabase.removeChannel(channel);
    };
  }, [name, sourcesKey, debounceMs]);
}