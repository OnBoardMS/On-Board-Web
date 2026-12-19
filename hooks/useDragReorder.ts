// hooks/useDragReorder.ts
"use client";

import { useCallback, useEffect, useRef, useState } from "react";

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

  // Arrastre táctil (celular): desplazamiento del dedo para mover el elemento arrastrado.
  const [touchOffset, setTouchOffset] = useState<{ x: number; y: number } | null>(null);
  const touchCleanupRef = useRef<(() => void) | null>(null);

  const reset = useCallback(() => {
    setDragKey(null);
    setHoverKey(null);
    setTouchOffset(null);
    dragKeyRef.current = null;
    rectsRef.current = new Map();
  }, []);

  useEffect(() => () => touchCleanupRef.current?.(), []);

  const measure = (wrapper: HTMLElement) => {
    const rects = new Map<string, DOMRect>();
    wrapper.parentElement
      ?.querySelectorAll<HTMLElement>(":scope > [data-drag-key]")
      .forEach((el) => rects.set(el.dataset.dragKey ?? "", el.getBoundingClientRect()));
    rectsRef.current = rects;
  };

  /**
   * Arrastre con el dedo: mantener presionado ~300 ms y mover. Antes de eso, un
   * movimiento es desplazamiento normal de la página. Al soltar llama a onDrop(desde, hasta).
   * El destino se calcula con las posiciones medidas al empezar (los wrappers no se mueven).
   */
  const touchStartHandler = (key: K, onDrop: (fromKey: K, toKey: K) => void) => (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchCleanupRef.current?.();
    const wrapper = e.currentTarget as HTMLElement;
    const start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    let dragging = false;
    let target: K | null = null;

    const keyAt = (x: number, y: number): K | null => {
      let found: K | null = null;
      rectsRef.current.forEach((r, k) => {
        if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) {
          found = keys.find((kk) => String(kk) === k) ?? null;
        }
      });
      return found;
    };

    const timer = window.setTimeout(() => {
      dragging = true;
      measure(wrapper);
      dragKeyRef.current = key;
      target = key;
      setDragKey(key);
      setHoverKey(key);
      setTouchOffset({ x: 0, y: 0 });
      navigator.vibrate?.(10);
    }, 300);

    const onMove = (ev: TouchEvent) => {
      const t = ev.touches[0];
      const dx = t.clientX - start.x;
      const dy = t.clientY - start.y;
      if (!dragging) {
        if (Math.hypot(dx, dy) > 8) cleanup(); // es desplazamiento: no arrastrar
        return;
      }
      ev.preventDefault(); // mientras se arrastra, la página no se desplaza
      setTouchOffset({ x: dx, y: dy });
      const over = keyAt(t.clientX, t.clientY);
      if (over !== null && over !== target) { target = over; setHoverKey(over); }
    };

    const onEnd = () => {
      const from = dragKeyRef.current;
      const to = target;
      const wasDragging = dragging;
      cleanup();
      if (!wasDragging) return;
      reset();
      if (from !== null && to !== null && from !== to) onDrop(from, to);
    };

    const cleanup = () => {
      window.clearTimeout(timer);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onEnd);
      touchCleanupRef.current = null;
    };

    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd);
    document.addEventListener("touchcancel", onEnd);
    touchCleanupRef.current = cleanup;
  };

  const itemHandlers = (key: K, onDrop: (fromKey: K, toKey: K) => void) => ({
    "data-drag-key": String(key),
    onDragStart: (e: React.DragEvent) => {
      // Si ya hay un arrastre con el dedo, no iniciar el arrastre nativo del navegador
      if (touchCleanupRef.current) { e.preventDefault(); return; }
      measure(e.currentTarget as HTMLElement);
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
    if (idx === draggingIdx && touchOffset) {
      // Con el dedo: el elemento sigue al dedo, por encima de los demás
      return {
        transform: `translate(${touchOffset.x}px, ${touchOffset.y}px) scale(1.06)`,
        transition: "none", position: "relative", zIndex: 20,
        boxShadow: "0 12px 28px -8px rgba(0,0,0,0.6)",
      };
    }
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

  return { dragKey, hoverKey, dragKeyRef, reset, itemHandlers, touchStartHandler, onContainerDragLeave, getStyle };
}

/** Devuelve una copia del arreglo con el elemento movido de `from` a `to`. */
export function moveItem<T>(arr: T[], from: number, to: number): T[] {
  const next = arr.slice();
  const [removed] = next.splice(from, 1);
  next.splice(to, 0, removed);
  return next;
}
