// hooks/useDragReorder.ts
"use client";

import { useCallback, useRef, useState } from "react";

/**
 * Reordenar con arrastrar y soltar (HTML5 drag & drop).
 *
 * Patrón: un WRAPPER fijo recibe los eventos (`itemHandlers`) y un div INTERNO
 * se desliza con `getStyle(index)`. Así el elemento que se mueve nunca sale
 * de debajo del cursor y el `drop` llega al destino correcto.
 *
 * @param keys Claves en el orden actual (ids de tarjetas o índices de la galería).
 * @param gap  Separación entre elementos, para calcular el desplazamiento (ej. "1.5rem").
 */
export function useDragReorder<K extends string | number>(keys: K[], gap: string) {
  const [dragKey, setDragKey] = useState<K | null>(null);
  const [hoverKey, setHoverKey] = useState<K | null>(null);
  // La ref está disponible en el mismo evento (el estado se actualiza un tick después).
  const dragKeyRef = useRef<K | null>(null);

  const reset = useCallback(() => {
    setDragKey(null);
    setHoverKey(null);
    dragKeyRef.current = null;
  }, []);

  const itemHandlers = (key: K, onDrop: (fromKey: K, toKey: K) => void) => ({
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(key));
      dragKeyRef.current = key;
      setTimeout(() => setDragKey(key), 0);
    },
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      if (hoverKey !== key) setHoverKey(key);
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      const fromKey = dragKeyRef.current;
      reset();
      if (fromKey === null || fromKey === key) return;
      onDrop(fromKey, key);
    },
    onDragEnd: reset,
  });

  // Al salir del contenedor (y no hacia un hijo), se quita el destino resaltado.
  const onContainerDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node)) setHoverKey(null);
  };

  const draggingIdx = dragKey !== null ? keys.indexOf(dragKey) : -1;
  const hoverIdx = hoverKey !== null ? keys.indexOf(hoverKey) : -1;

  const getStyle = (idx: number): React.CSSProperties => {
    const base: React.CSSProperties = { transition: "transform 200ms ease, opacity 200ms ease" };
    if (draggingIdx === -1 || hoverIdx === -1 || draggingIdx === hoverIdx) return base;
    if (idx === draggingIdx) return { ...base, opacity: 0.4 };
    if (draggingIdx < hoverIdx && idx > draggingIdx && idx <= hoverIdx) {
      return { ...base, transform: `translateX(calc(-100% - ${gap}))` };
    }
    if (draggingIdx > hoverIdx && idx < draggingIdx && idx >= hoverIdx) {
      return { ...base, transform: `translateX(calc(100% + ${gap}))` };
    }
    return base;
  };

  return { dragKey, hoverKey, dragKeyRef, reset, itemHandlers, onContainerDragLeave, getStyle };
}

/** Devuelve una copia del arreglo con el elemento movido de `from` a `to`. */
export function moveItem<T>(arr: T[], from: number, to: number): T[] {
  const next = arr.slice();
  const [removed] = next.splice(from, 1);
  next.splice(to, 0, removed);
  return next;
}
