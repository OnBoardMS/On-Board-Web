// hooks/usePanelT.ts
// Textos del panel en el idioma elegido con el botón ES/EN (el mismo idioma que guarda la landing).
"use client";

import { useLanguage } from "@/components/LanguageContext";
import { panelTranslations } from "@/data/panelTranslations";

export function usePanelT() {
  const { language } = useLanguage();
  return {
    t: panelTranslations[language],
    language,
    /** Para Intl (nombres de días y meses). Las fechas siguen en MM/DD/YYYY y hora de Nashville. */
    locale: language === "en" ? "en-US" : "es",
  };
}
