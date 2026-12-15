// components/LanguageContext.tsx
"use client";

import { createContext, useContext, useEffect, useState } from "react";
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

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  // 👇 Inicialización síncrona: leemos localStorage en el primer render
  const [language, setLanguage] = useState<Language>(() => {
    if (typeof window === "undefined") return "es";
    const saved = localStorage.getItem("onboard-lang") as Language;
    return saved === "es" || saved === "en" ? saved : "es";
  });

  const [isLoaded, setIsLoaded] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return localStorage.getItem("onboard-lang") !== null;
  });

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