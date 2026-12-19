// components/LanguageContext.tsx
"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useState } from "react";
import { translations } from "@/data/translations";

type Language = "es" | "en";
type Dictionary = typeof translations.es;

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: Dictionary;
  isLoaded: boolean;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

// useLayoutEffect en el navegador (corre antes de pintar); en el servidor no hace nada y avisaría.
const useBrowserLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  // El primer render debe ser igual al del servidor (que no tiene localStorage): siempre "es".
  // Si se leyera localStorage aquí, un visitante en inglés provocaría un error de hidratación
  // y React descartaría todo el HTML del servidor para volver a dibujar la página.
  const [language, setLanguage] = useState<Language>("es");
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  // Justo después de montar, antes de que el navegador pinte: aplicar el idioma guardado.
  useBrowserLayoutEffect(() => {
    const saved = localStorage.getItem("onboard-lang");
    if (saved === "es" || saved === "en") setLanguage(saved);
    setIsLoaded(saved !== null);
  }, []);

  const handleSetLanguage = (lang: Language) => {
    setLanguage(lang);
    localStorage.setItem("onboard-lang", lang);
    setIsLoaded(true);
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage: handleSetLanguage, t: translations[language], isLoaded }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error("useLanguage must be used within LanguageProvider");
  return context;
}