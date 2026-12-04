"use client";

import { useEffect, useState } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useLanguage } from "@/components/LanguageContext";

export default function PrivacyPolicy() {
  const { t } = useLanguage();
  const [mounted, setMounted] = useState(false);

  // Este useEffect asegura que el componente solo se renderice en el cliente
  // y espere a que el idioma se cargue desde el localStorage
  useEffect(() => {
    setMounted(true);
  }, []);

  // Mientras el idioma se está cargando, mostramos un fondo oscuro vacío
  // (o podrías poner un spinner si quisieras).
  if (!mounted) {
    return (
      <main className="min-h-screen bg-[#070a12]"></main>
    );
  }

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#070a12] text-gray-300 pt-32 pb-24">
        <div className="mx-auto max-w-4xl px-5 sm:px-8">
          
          <h1 className="font-display text-4xl md:text-5xl font-bold text-brand-cream mb-4">
            {t.privacy.title}
          </h1>
          <p className="text-sm text-gray-500 mb-12">{t.privacy.lastUpdate}</p>

          <div className="space-y-8 text-sm sm:text-base leading-relaxed">
            {t.privacy.sections.map((section, index) => (
              <section key={index}>
                <h2 className="text-xl font-semibold text-brand-cream mb-3">{section.title}</h2>
                <p>{section.text}</p>
              </section>
            ))}
          </div>

        </div>
      </main>
      <Footer />
    </>
  );
}