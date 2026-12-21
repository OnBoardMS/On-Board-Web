"use client";

import { useEffect, useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const REPEAT = 12;

// Banda con el nombre de la marca que se desplaza mientras se hace scroll.
export default function ScrollMarquee({ reverse = false }: { reverse?: boolean }) {
  const bandRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    const anim = gsap.fromTo(row,
      { xPercent: reverse ? -30 : 0 },
      {
        xPercent: reverse ? 0 : -30,
        ease: "none",
        scrollTrigger: { trigger: bandRef.current, start: "top bottom", end: "bottom top", scrub: 0.5 },
      });
    return () => {
      anim.scrollTrigger?.kill();
      anim.kill();
    };
  }, [reverse]);

  return (
    <div ref={bandRef} aria-hidden className="relative overflow-hidden bg-blue-500 py-2.5 sm:py-3">
      <div ref={rowRef} className="flex w-max items-center gap-5 sm:gap-7">
        {Array.from({ length: REPEAT }).map((_, i) => (
          <div key={i} className="flex shrink-0 items-center gap-5 sm:gap-7">
            <span className="whitespace-nowrap font-display text-base font-semibold tracking-tight text-brand-cream sm:text-xl">
              On Board Marketing Solutions
            </span>
            <span className="relative h-6 w-6 shrink-0 sm:h-7 sm:w-7">
              <Image src="/img/logo-circular.svg" alt="" fill sizes="28px" className="object-contain" />
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
