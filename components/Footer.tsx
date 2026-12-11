"use client";
import Link from "next/link";
import Image from "next/image";
import { useLanguage } from "./LanguageContext";

export default function Footer() {
  const { t } = useLanguage();
  const year = new Date().getFullYear();

  const LINKS = [
    { label: t.footer.links[0], href: "#servicios" },
    { label: t.footer.links[1], href: "#metodo" },
    { label: t.footer.links[2], href: "#contacto" },
    { label: t.footer.links[3], href: "/privacidad" },
  ];

  // 👇 FUNCIÓN PARA FORZAR LA RECARGA Y MOSTRAR EL PRELOADER
  const handleLogoClick = (e: React.MouseEvent) => {
    e.preventDefault();
    // Esto fuerza al navegador a recargar la página por completo, 
    // disparando el Preloader y manteniendo el idioma del localStorage.
    window.location.href = "/panel/login";
  };

  return (
    <footer className="border-t border-white/[0.06]">
      <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8 sm:py-12 lg:px-10">
        
        <div className="flex flex-col items-center gap-8 sm:flex-row sm:justify-between">
          
          {/* 👇 Reemplazamos el <Link> por un <div> con onClick */}
          <div 
            onClick={handleLogoClick}
            className="flex items-center justify-center w-full sm:w-auto cursor-pointer hover:opacity-80 transition-opacity"
          >
            <div className="relative h-7 w-28 sm:h-8 sm:w-32">
              <Image 
                src="/img/logo-principal.svg" 
                alt="On Board Logo" 
                fill 
                className="object-contain object-center sm:object-left" 
              />
            </div>
          </div>

          <nav>
            <ul className="flex flex-wrap items-center justify-center gap-x-7 gap-y-3">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className="text-[0.78rem] text-gray-500 transition-colors duration-300 hover:text-brand-cream">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-8 flex flex-col items-center gap-3 border-t border-white/[0.06] pt-6 sm:flex-row sm:justify-between">
          <p className="text-[0.7rem] text-gray-600 text-center sm:text-left">
            © {year} {t.footer.copyright}
          </p>
          <p className="text-[0.6rem] uppercase tracking-[0.28em] text-gray-700 text-center sm:text-right">
            {t.footer.tagline}
          </p>
        </div>
      </div>
    </footer>
  );
}