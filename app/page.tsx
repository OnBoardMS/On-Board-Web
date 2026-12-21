import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import Stats from "@/components/Stats";
import Services from "@/components/Services";
import Portfolio from "@/components/Portfolio";
import WebShowcase from "@/components/WebShowcase";
import PinUnder from "@/components/PinUnder";
import About from "@/components/About";
import Approach from "@/components/Approach";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";
import { getPortfolioItems } from "@/utils/portfolio";

// La página se guarda en caché y se regenera como máximo cada 60 s.
export const revalidate = 60;

export default async function Home() {
  const portfolioItems = await getPortfolioItems();

  return (
    <>
      <Navbar />
      <main className="overflow-x-clip">
        <Hero />
        <Stats />
        <Services />
        {/* Portafolio se queda quieto al terminar y "Páginas web" sube tapándolo como una hoja blanca
            de esquinas redondeadas (sin franjas: la entrada al blanco es más suave) */}
        <div>
          <PinUnder>
            <Portfolio items={portfolioItems} />
          </PinUnder>
          <div className="relative z-10 rounded-[28px] shadow-[0_-24px_48px_-16px_rgba(0,0,0,0.45)] sm:rounded-[40px]">
            {/* Detrás de las esquinas de abajo: el color de la página (si no, se asomaba Trabajos recientes, que es de otro tono) */}
            <div aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-12 bg-background" />
            <WebShowcase />
          </div>
        </div>
        <About />
        <Approach />
        <Contact />
      </main>
      <Footer />
    </>
  );
}