import Navbar from "@/components/Navbar";
import Hero from "@/components/Hero";
import Stats from "@/components/Stats";
import Services from "@/components/Services";
import Portfolio from "@/components/Portfolio";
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
        <Portfolio items={portfolioItems} />
        <About />
        <Approach />
        <Contact />
      </main>
      <Footer />
    </>
  );
}