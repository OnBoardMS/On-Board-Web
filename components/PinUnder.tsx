"use client";

import { useEffect, useRef } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";

// La sección se queda quieta al llegar a su final y lo que viene después sube tapándola.
// (Lo que la tapa debe ir en un bloque con fondo y z-index mayor, dentro del mismo contenedor.)
export default function PinUnder({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    // Se fija cuando su borde de abajo toca el borde de abajo de la ventana
    const update = () => {
      el.style.top = `${Math.min(0, window.innerHeight - el.offsetHeight)}px`;
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("resize", update);

    // Mientras GSAP mide posiciones, se quita el fijado para que no mida la sección corrida
    const unstick = () => { el.style.position = "relative"; };
    const restick = () => { el.style.position = ""; };
    ScrollTrigger.addEventListener("refreshInit", unstick);
    ScrollTrigger.addEventListener("refresh", restick);

    return () => {
      ro.disconnect();
      window.removeEventListener("resize", update);
      ScrollTrigger.removeEventListener("refreshInit", unstick);
      ScrollTrigger.removeEventListener("refresh", restick);
    };
  }, []);

  return (
    <div ref={ref} className="sticky z-0">
      {children}
    </div>
  );
}
