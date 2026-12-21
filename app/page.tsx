import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import Stats from "@/components/Stats";
import Services from "@/components/Services";
import Portfolio from "@/components/Portfolio";
import WebShowcase from "@/components/WebShowcase";
import ScrollMarquee from "@/components/ScrollMarquee";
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
        {/* Portafolio se queda quieto al terminar y la franja con "Páginas web" sube tapándolo */}
        <div>
          <PinUnder>
            <Portfolio items={portfolioItems} />
          </PinUnder>
          <div className="relative z-10 shadow-[0_-24px_48px_-16px_rgba(0,0,0,0.45)]">
            <ScrollMarquee />
            <WebShowcase />
          </div>
        </div>
        <ScrollMarquee reverse />
        <About />
        <Approach />
        <Contact />
      </main>
      <Footer />
    </>
  );
}