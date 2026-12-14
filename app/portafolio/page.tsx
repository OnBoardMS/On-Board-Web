// app/portafolio/page.tsx
"use client";

import { useState, useEffect, useMemo } from "react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import Reveal from "@/components/Reveal";
import { ArrowUpRight, Play, X, Loader2 } from "lucide-react";
import { useLanguage } from "@/components/LanguageContext";
import { createClient } from "@/utils/supabase/client";

type PortfolioItem = {
  id: string;
  category: 'identidad' | 'audiovisual';
  pretitle: string;
  title: string;
  description: string;
  cover_image: string;
  youtube_url: string;
  gallery_images: string[];
};

export default function PortfolioPage() {
  const { t } = useLanguage();
  const supabase = useMemo(() => createClient(), []);
  
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Estado para el modal de Behance
  const [selectedGallery, setSelectedGallery] = useState<{title: string, images: string[]} | null>(null);

  useEffect(() => {
    const fetchPortfolio = async () => {
      const { data } = await supabase.from('portfolio_items').select('*').order('created_at', { ascending: false });
      if (data) setItems(data as PortfolioItem[]);
      setLoading(false);
    };
    fetchPortfolio();
  }, [supabase]);

  // Bloquear el scroll del fondo cuando el modal está abierto
  useEffect(() => {
    if (selectedGallery) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = 'auto';
    return () => { document.body.style.overflow = 'auto'; };
  }, [selectedGallery]);

  const clients = items.filter(i => i.category === 'identidad');
  const videos = items.filter(i => i.category === 'audiovisual');

  return (
    <>
      <Navbar />
      <main className="min-h-screen bg-[#fafafa] text-neutral-900 pt-32 pb-24 overflow-x-clip">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          
          <Reveal>
            <div className="max-w-3xl mb-16">
              <span className="text-[0.7rem] font-medium uppercase tracking-[0.2em] text-blue-600">
                {t.portfolioPage.label}
              </span>
              <h1 className="mt-4 font-display text-4xl sm:text-5xl md:text-6xl font-bold tracking-tight text-neutral-900">
                {t.portfolioPage.title1} <br /> {t.portfolioPage.title2}
              </h1>
              <p className="mt-6 text-neutral-600 text-lg">
                {t.portfolioPage.subtitle}
              </p>
            </div>
          </Reveal>

          {loading ? (
             <div className="flex justify-center py-20"><Loader2 className="w-10 h-10 text-blue-600 animate-spin" /></div>
          ) : (
            <>
              {/* SECCIÓN 1: Identidad */}
              <section className="mb-24">
                <Reveal>
                  <h2 className="text-3xl sm:text-4xl font-semibold text-blue-600 mb-8 border-b border-neutral-200 pb-4">
                    {t.portfolioPage.section1}
                  </h2>
                </Reveal>
                
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                  {clients.map((client, i) => (
                    <Reveal key={client.id} delay={i * 0.1}>
                      {/* Al hacer clic, abrimos el modal en lugar de ir a un PDF */}
                      <button 
                        onClick={() => setSelectedGallery({ title: client.title, images: client.gallery_images })}
                        className="text-left w-full group flex flex-col rounded-2xl border border-neutral-200 bg-white overflow-hidden shadow-sm transition-all duration-300 hover:shadow-xl hover:-translate-y-1"
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-neutral-100 border-b border-neutral-100">
                          <img src={client.cover_image} alt={client.title} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                          <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-md p-2 rounded-full opacity-0 group-hover:opacity-100 transition-all duration-300 shadow-sm">
                            <ArrowUpRight className="h-4 w-4 text-neutral-900" />
                          </div>
                        </div>
                        <div className="p-6 flex flex-col flex-grow">
                          <span className="text-[0.65rem] font-semibold uppercase tracking-wider text-blue-600 mb-2">
                            {client.pretitle}
                          </span>
                          <h3 className="font-display text-xl font-semibold text-neutral-900 mb-2">
                            {client.title}
                          </h3>
                          <p className="text-sm text-neutral-500 leading-relaxed mt-auto">
                            {client.description}
                          </p>
                        </div>
                      </button>
                    </Reveal>
                  ))}
                </div>
              </section>

              {/* SECCIÓN 2: Audiovisual */}
              <section>
                <Reveal>
                  <h2 className="text-3xl sm:text-4xl font-semibold text-blue-600 mb-8 border-b border-neutral-200 pb-4">
                    {t.portfolioPage.section2}
                  </h2>
                </Reveal>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                  {videos.map((video, i) => (
                    <Reveal key={video.id} delay={i * 0.1}>
                      <a href={video.youtube_url} target="_blank" rel="noopener noreferrer" className="group relative flex aspect-video w-full flex-col justify-end rounded-2xl overflow-hidden bg-neutral-900 shadow-md transition-all duration-300 hover:shadow-xl hover:-translate-y-1">
                        <img src={video.cover_image} alt={video.title} className="absolute inset-0 h-full w-full object-cover opacity-80 transition-transform duration-700 group-hover:scale-105 group-hover:opacity-100" />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent transition-opacity duration-300 group-hover:opacity-90" />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <div className="flex h-14 w-14 items-center justify-center rounded-full border border-white/30 bg-white/20 backdrop-blur-md text-white transition-transform duration-300 group-hover:scale-110">
                            <Play className="h-5 w-5 ml-1" fill="currentColor" />
                          </div>
                        </div>
                        <div className="relative z-10 p-6">
                          <p className="text-[0.65rem] font-semibold uppercase tracking-wider text-blue-400 mb-1">{video.pretitle}</p>
                          <h3 className="font-display text-lg font-medium text-white">{video.title}</h3>
                        </div>
                      </a>
                    </Reveal>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </main>
      <Footer />

      {/* MODAL ESTILO BEHANCE */}
      {selectedGallery && (
        <div className="fixed inset-0 z-[100] bg-neutral-950/95 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-300">
          <div className="sticky top-0 w-full flex justify-between items-center p-4 sm:p-6 bg-neutral-950/80 backdrop-blur-md z-10 border-b border-white/10">
            <h2 className="text-white font-display text-xl sm:text-2xl font-semibold truncate pr-4">{selectedGallery.title}</h2>
            <button onClick={() => setSelectedGallery(null)} className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors">
              <X className="h-6 w-6" />
            </button>
          </div>
          <div className="max-w-7xl mx-auto flex flex-col gap-0 pb-20">
            {selectedGallery.images.map((img, i) => (
              <img key={i} src={img} alt={`${selectedGallery.title} - ${i}`} className="w-full h-auto block" />
            ))}
          </div>
        </div>
      )}
    </>
  );
}