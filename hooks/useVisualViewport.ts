// hooks/useVisualViewport.ts
// Área visible real de la pantalla (sin el teclado del celular) en variables CSS:
//   --vv-height: alto visible   --vv-top: cuánto se desplazó la vista
// En el celular el teclado no achica la página: el navegador la desliza. Con estas variables
// el chat (contenedor fijo) ocupa exactamente lo visible, como una app de mensajes.
//
// Para que se sienta como una app:
// - Al tocar un campo, el chat se ajusta a la altura del teclado en el mismo momento
//   (la altura se recuerda de la vez anterior) y sube junto con él.
// - En iPhone, el campo se enfoca cuando ya quedó por encima del teclado, así Safari
//   no desliza toda la página (eso hacía que "subiera todo y luego bajara").
// - Al cerrar el teclado, el chat vuelve a su alto completo sin esperar a que el navegador avise.
"use client";

import { useEffect } from "react";

const KB_KEY = "onboard-kb-height";
const isTextField = (el: EventTarget | null): el is HTMLInputElement | HTMLTextAreaElement =>
  el instanceof HTMLTextAreaElement ||
  (el instanceof HTMLInputElement && !["checkbox", "radio", "button", "submit", "file", "range", "color"].includes(el.type));

const isIOS = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export function useVisualViewport() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;
    const touch = window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    const ios = isIOS();

    const setVars = (height: number, top: number) => {
      root.style.setProperty("--vv-height", `${Math.round(height)}px`);
      root.style.setProperty("--vv-top", `${Math.round(top)}px`);
    };
    // Altura del teclado recordada (la primera vez, un valor típico de celular)
    const keyboardGuess = () => {
      const saved = Number(localStorage.getItem(KB_KEY));
      return saved > 120 ? saved : Math.round(window.innerHeight * 0.42);
    };

    // Lo que dice el navegador (también corrige el valor anticipado si no coincidía)
    const update = () => {
      const kb = window.innerHeight - vv.height;
      if (kb > 120) localStorage.setItem(KB_KEY, String(Math.round(kb)));
      setVars(vv.height, vv.offsetTop);
    };
    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);

    // Al enfocar un campo: anticipar el teclado para subir el chat al mismo tiempo
    const onFocusIn = (e: FocusEvent) => {
      if (!touch || !isTextField(e.target)) return;
      if (window.innerHeight - vv.height > 120) return; // el teclado ya está abierto
      setVars(window.innerHeight - keyboardGuess(), 0);
    };
    // Al salir del campo: si no se pasó a otro campo, el teclado se cierra → alto completo ya
    const onFocusOut = () => {
      if (!touch) return;
      setTimeout(() => {
        if (isTextField(document.activeElement)) return;
        setVars(window.innerHeight, 0);
      }, 0);
    };

    // iPhone: enfocar el campo cuando ya está por encima del teclado, para que Safari no deslice la página
    const onTouchEnd = (e: TouchEvent) => {
      const el = e.target;
      if (!ios || !isTextField(el) || document.activeElement === el) return;
      if (!el.closest("[data-chat-root]")) return;
      const kb = keyboardGuess();
      if (el.getBoundingClientRect().bottom < window.innerHeight - kb) return; // ya queda visible
      e.preventDefault();
      root.classList.add("kb-no-anim");
      setVars(window.innerHeight - kb, 0);
      el.getBoundingClientRect(); // aplicar el nuevo alto antes de enfocar
      el.focus({ preventScroll: true });
      requestAnimationFrame(() => root.classList.remove("kb-no-anim"));
    };

    // Con el teclado abierto el iPhone deja arrastrar la página completa aunque esté fija
    // (y el chat se "buguea" al seguirla). Se bloquea el arrastre salvo sobre una lista que
    // tenga contenido para deslizar (chats, usuarios, mensajes), y nunca pasa a la página
    // al llegar al principio o al final de la lista.
    let startY = 0;
    const scrollableParent = (node: EventTarget | null) => {
      let el = node instanceof Element ? node : null;
      while (el && el !== document.body) {
        const oy = getComputedStyle(el).overflowY;
        if ((oy === "auto" || oy === "scroll") && el.scrollHeight > el.clientHeight + 1) return el;
        el = el.parentElement;
      }
      return null;
    };
    const onTouchStart = (e: TouchEvent) => { startY = e.touches[0]?.clientY ?? 0; };
    const onTouchMove = (e: TouchEvent) => {
      if (!touch || e.touches.length > 1) return; // pellizcar para zoom sigue igual
      const target = e.target;
      // Dentro del campo enfocado se deja mover el cursor / seleccionar texto
      if (isTextField(target) && document.activeElement === target && target.scrollHeight <= target.clientHeight + 1) return;
      const scroller = scrollableParent(target);
      if (!scroller) { e.preventDefault(); return; }
      const dy = (e.touches[0]?.clientY ?? 0) - startY;
      const atTop = scroller.scrollTop <= 0;
      const atBottom = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;
      if ((atTop && dy > 0) || (atBottom && dy < 0)) e.preventDefault();
    };

    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    document.addEventListener("touchend", onTouchEnd, { passive: false });
    document.addEventListener("touchstart", onTouchStart, { passive: true });
    document.addEventListener("touchmove", onTouchMove, { passive: false });
    return () => {
      document.removeEventListener("touchstart", onTouchStart);
      document.removeEventListener("touchmove", onTouchMove);
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
      document.removeEventListener("touchend", onTouchEnd);
      root.style.removeProperty("--vv-height");
      root.style.removeProperty("--vv-top");
    };
  }, []);
}
