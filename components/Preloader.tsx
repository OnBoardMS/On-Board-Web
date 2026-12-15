// components/Preloader.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import Image from "next/image";
import { useLanguage } from "./LanguageContext";
import { usePathname } from "next/navigation";

export default function Preloader() {
  const containerRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const optionsRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const { setLanguage, isLoaded } = useLanguage();

  // 👇 Inicialización síncrona: sin flash
  const [hasSavedLanguage] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return !!localStorage.getItem("onboard-lang");
  });

  const [step, setStep] = useState<"logo" | "options" | "exit">("logo");

  // Bloquear scroll mientras el preloader esté activo en "/"
  useEffect(() => {
    if (pathname !== "/") return;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, [pathname]);

  // Timeline principal
  useEffect(() => {
    if (pathname !== "/") return;

    const tl = gsap.timeline({
      onComplete: () => {
        if (hasSavedLanguage) {
          // Ya hay idioma: salir directo
          setStep("exit");
          gsap.to(containerRef.current, {
            opacity: 0, duration: 0.8, ease: "power2.inOut",
            onComplete: () => {
              document.body.style.overflow = "";
              window.scrollTo(0, 0);
            }
          });
        } else {
          // Primera vez: mostrar opciones
          setStep("options");
        }
      }
    });

    tl.to(logoRef.current, { opacity: 1, y: 0, duration: 0.8, ease: "power2.out", delay: 0.5 })
      .to(logoRef.current, { y: -30, opacity: 0, duration: 0.6, delay: 0.8, ease: "power2.in" });
  }, [pathname, hasSavedLanguage]);

  // Animar opciones de idioma
  useEffect(() => {
    if (pathname !== "/") return;
    if (step === "options" && optionsRef.current) {
      gsap.fromTo(optionsRef.current,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.8, ease: "power3.out" }
      );
    }
  }, [step, pathname]);

  const handleLanguageSelect = (lang: "es" | "en") => {
    setLanguage(lang);
    setStep("exit");
    gsap.to(containerRef.current, {
      opacity: 0, duration: 0.8, ease: "power2.inOut",
      onComplete: () => {
        document.body.style.overflow = "";
        window.scrollTo(0, 0);
      }
    });
  };

  // Si no estamos en "/" no renderizamos
  if (pathname !== "/") return null;

  return (
    <div
      ref={containerRef}
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#070a12] ${step === "exit" ? "pointer-events-none" : ""}`}
    >
      {/* PASO 1: LOGO */}
      <div ref={logoRef} className="absolute flex flex-col items-center opacity-0 translate-y-6">
        <div className="relative w-56 h-28 sm:w-72 sm:h-36 flex items-center justify-center">
          <Image src="/img/logo-secundario.svg" alt="On Board Logo" fill className="object-contain" priority />
        </div>
      </div>

      {/* PASO 2: SOLO si no hay idioma guardado */}
      {!hasSavedLanguage && step === "options" && (
        <div ref={optionsRef} className="absolute flex flex-col items-center gap-6 opacity-0">
          <p className="text-gray-400 text-xs uppercase tracking-[0.2em] mb-2 font-medium">Select Language</p>
          <div className="flex gap-4">
            <button onClick={() => handleLanguageSelect("es")} className="px-10 py-4 rounded-full border border-blue-500/50 text-brand-cream font-medium transition-all duration-300 hover:bg-blue-600 hover:border-blue-500">Español</button>
            <button onClick={() => handleLanguageSelect("en")} className="px-10 py-4 rounded-full border border-blue-500/50 text-brand-cream font-medium transition-all duration-300 hover:bg-blue-600 hover:border-blue-500">English</button>
          </div>
        </div>
      )}
    </div>
  );
}