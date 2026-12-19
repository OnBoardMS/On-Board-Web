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
 * Al empezar a arrastrar se miden las posiciones reales de los wrappers (que no se
 * mueven), y cada elemento se desliza exactamente a la casilla de su vecino. Así la
 * animación es fiel también entre filas de una cuadrícula: el último de una fila baja
 * al inicio de la siguiente, en vez de salirse por el borde.
 *
 * @param keys Claves en el orden actual (ids de tarjetas o índices de la galería).
 * @param gap  Separación entre elementos, para calcular el desplazamiento (ej. "1.5rem").
 */
export function useDragReorder<K extends string | number>(keys: K[], gap: string) {
  const [dragKey, setDragKey] = useState<K | null>(null);
  const [hoverKey, setHoverKey] = useState<K | null>(null);
  // La ref está disponible en el mismo evento (el estado se actualiza un tick después).
  const dragKeyRef = useRef<K | null>(null);
  // Posición de cada wrapper (por clave) medida al empezar el arrastre.
  const rectsRef = useRef<Map<string, DOMRect>>(new Map());

  const reset = useCallback(() => {
    setDragKey(null);
    setHoverKey(null);
    dragKeyRef.current = null;
    rectsRef.current = new Map();
  }, []);

  const itemHandlers = (key: K, onDrop: (fromKey: K, toKey: K) => void) => ({
    "data-drag-key": String(key),
    onDragStart: (e: React.DragEvent) => {
      const rects = new Map<string, DOMRect>();
      e.currentTarget.parentElement
        ?.querySelectorAll<HTMLElement>(":scope > [data-drag-key]")
        .forEach((el) => rects.set(el.dataset.dragKey ?? "", el.getBoundingClientRect()));
      rectsRef.current = rects;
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

  // Desplazamiento para que el elemento `idx` ocupe la casilla del elemento `targetIdx`.
  // Si no hay medidas (no debería pasar), se usa el deslizamiento horizontal de antes.
  const shiftTo = (idx: number, targetIdx: number, fallback: string): string => {
    const own = rectsRef.current.get(String(keys[idx]));
    const target = rectsRef.current.get(String(keys[targetIdx]));
    if (!own || !target) return fallback;
    return `translate(${target.left - own.left}px, ${target.top - own.top}px)`;
  };

  const getStyle = (idx: number): React.CSSProperties => {
    const base: React.CSSProperties = { transition: "transform 200ms ease, opacity 200ms ease" };
    if (draggingIdx === -1 || hoverIdx === -1 || draggingIdx === hoverIdx) return base;
    if (idx === draggingIdx) return { ...base, opacity: 0.4 };
    if (draggingIdx < hoverIdx && idx > draggingIdx && idx <= hoverIdx) {
      return { ...base, transform: shiftTo(idx, idx - 1, `translateX(calc(-100% - ${gap}))`) };
    }
    if (draggingIdx > hoverIdx && idx < draggingIdx && idx >= hoverIdx) {
      return { ...base, transform: shiftTo(idx, idx + 1, `translateX(calc(100% + ${gap}))`) };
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
