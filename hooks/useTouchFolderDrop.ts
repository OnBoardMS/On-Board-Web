// hooks/useTouchFolderDrop.ts
// Arrastrar con el dedo (celular) un archivo o una carpeta y soltarlo sobre una carpeta.
// Mantén presionado ~0.3 s para empezar; si el dedo se mueve antes, se trata como desplazamiento normal.
// Los destinos se marcan con el atributo data-drop-folder (id de la carpeta, o "root" para la raíz).
"use client";

import { useEffect, useRef, useState } from "react";

export type TouchDragItem = { type: "file" | "folder"; id: string; name: string };
type ActiveDrag = TouchDragItem & { x: number; y: number };

const LONG_PRESS_MS = 300;
const MOVE_TOLERANCE_PX = 10;
const EDGE_PX = 90; // cerca del borde de la pantalla, la página se desplaza sola
const SCROLL_STEP_PX = 12;

export function useTouchFolderDrop(
  enabled: boolean,
  onDrop: (item: TouchDragItem, targetFolderId: string | null) => void
) {
  const [active, setActive] = useState<ActiveDrag | null>(null);
  const [hoverTarget, setHoverTarget] = useState<string | null>(null);
  const draggingRef = useRef(false);
  const cleanupRef = useRef<(() => void) | null>(null);
  const onDropRef = useRef(onDrop);
  onDropRef.current = onDrop;

  useEffect(() => () => cleanupRef.current?.(), []);

  const start = (item: TouchDragItem) => (e: React.TouchEvent) => {
    if (!enabled || e.touches.length !== 1) return;
    cleanupRef.current?.();

    const origin = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    let point = origin;
    let hover: string | null = null;
    let raf = 0;
    const scroller = document.querySelector("main");

    const updateHover = () => {
      const el = document.elementFromPoint(point.x, point.y) as HTMLElement | null;
      const target = el?.closest<HTMLElement>("[data-drop-folder]")?.dataset.dropFolder ?? null;
      hover = target && !(item.type === "folder" && target === item.id) ? target : null;
      setHoverTarget(hover);
    };

    const tick = () => {
      // Solo se desplaza sola cuando el dedo ya se movió (no al empezar cerca del borde)
      const moved = Math.hypot(point.x - origin.x, point.y - origin.y) > 30;
      if (scroller && moved) {
        if (point.y < EDGE_PX) scroller.scrollBy(0, -SCROLL_STEP_PX);
        else if (point.y > window.innerHeight - EDGE_PX) scroller.scrollBy(0, SCROLL_STEP_PX);
      }
      updateHover();
      raf = requestAnimationFrame(tick);
    };

    const timer = window.setTimeout(() => {
      draggingRef.current = true;
      navigator.vibrate?.(15);
      setActive({ ...item, ...point });
      raf = requestAnimationFrame(tick);
    }, LONG_PRESS_MS);

    function cleanup() {
      window.clearTimeout(timer);
      cancelAnimationFrame(raf);
      document.removeEventListener("touchmove", onMove);
      document.removeEventListener("touchend", onEnd);
      document.removeEventListener("touchcancel", onEnd);
      draggingRef.current = false;
      cleanupRef.current = null;
      setActive(null);
      setHoverTarget(null);
    }

    function onMove(ev: TouchEvent) {
      point = { x: ev.touches[0].clientX, y: ev.touches[0].clientY };
      if (!draggingRef.current) {
        if (Math.hypot(point.x - origin.x, point.y - origin.y) > MOVE_TOLERANCE_PX) cleanup();
        return;
      }
      ev.preventDefault(); // mientras se arrastra, la página no se desplaza con el dedo
      setActive(a => (a ? { ...a, ...point } : a));
    }

    function onEnd(ev: TouchEvent) {
      const wasDragging = draggingRef.current;
      const target = hover;
      cleanup();
      if (!wasDragging) return;
      ev.preventDefault(); // evita el clic que abriría la carpeta o el archivo
      if (target) onDropRef.current(item, target === "root" ? null : target);
    }

    document.addEventListener("touchmove", onMove, { passive: false });
    document.addEventListener("touchend", onEnd, { passive: false });
    document.addEventListener("touchcancel", onEnd);
    cleanupRef.current = cleanup;
  };

  return { active, hoverTarget, isTouchDragging: () => draggingRef.current, start };
}
