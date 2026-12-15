// components/Portfolio.tsx
"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import Link from "next/link";
import Reveal from "./Reveal";
import { ArrowUpRight, Play, ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { useLanguage } from "./LanguageContext";
import { createClient } from "@/utils/supabase/client";

type PortfolioItem = {
  id: string; category: 'identidad' | 'audiovisual';
  pretitle: string | null; title: string; description: string | null;
  cover_image: string | null; youtube_url: string | null; gallery_images: string[];
  pretitle_en: string | null; title_en: string | null; description_en: string | null;
  cover_image_en: string | null; gallery_images_en: string[];
  sort_order: number;
};

export default function Portfolio() {
  const { t, language } = useLanguage();
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedGallery, setSelectedGallery] = useState<{ title: string; images: string[] } | null>(null);

  useEffect(() => {
    const fetchPortfolio = async () => {
      const { data } = await supabase.from('portfolio_items').select('*').order('sort_order', { ascending: true });
      if (data) setItems(data as PortfolioItem[]);
      setLoading(false);
    };
    fetchPortfolio();
  }, [supabase]);

  useEffect(() => {
    if (selectedGallery) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = 'auto';
    return () => { document.body.style.overflow = 'auto'; };
  }, [selectedGallery]);

  const clients = items.filter(i => i.category === 'identidad');
  const videos = items.filter(i => i.category === 'audiovisual');

  // 👇 Helpers i18n
  const L = (es: string | null, en: string | null) => {
    if (language === 'en' && en) return en;
    return es || '';
  };

  const autoplay1 = useRef(Autoplay({ delay: 3000, stopOnInteraction: false, stopOnMouseEnter: true }));
  const [emblaRef1, emblaApi1] = useEmblaCarousel({ loop: true, align: "center" }, [autoplay1.current]);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const onSelect = useCallback(() => {
    if (!emblaApi1) return;
    setSelectedIndex(emblaApi1.selectedScrollSnap());
  }, [emblaApi1]);

  useEffect(() => {
    if (!emblaApi1) return;
    onSelect();
    emblaApi1.on("select", onSelect);
    emblaApi1.on("reInit", onSelect);
  }, [emblaApi1, onSelect]);

  const scrollPrev1 = useCallback(() => { if (emblaApi1) { emblaApi1.scrollPrev(); autoplay1.current?.reset(); } }, [emblaApi1]);
  const scrollNext1 = useCallback(() => { if (emblaApi1) { emblaApi1.scrollNext(); autoplay1.current?.reset(); } }, [emblaApi1]);

  const autoplay2 = useRef(Autoplay({ delay: 4000, stopOnInteraction: false, stopOnMouseEnter: true }));
  const [emblaRef2, emblaApi2] = useEmblaCarousel({ loop: true, align: "start", skipSnaps: true }, [autoplay2.current]);
  const scrollPrev2 = useCallback(() => { if (emblaApi2) { emblaApi2.scrollPrev(); autoplay2.current?.reset(); } }, [emblaApi2]);
  const scrollNext2 = useCallback(() => { if (emblaApi2) { emblaApi2.scrollNext(); autoplay2.current?.reset(); } }, [emblaApi2]);

  if (loading) return <div className="py-24 flex justify-center bg-[#070a12]"><Loader2 className="w-10 h-10 text-blue-500 animate-spin" /></div>;
  if (items.length === 0) return null;

  return (
    <>
      <section id="portafolio" className="scroll-mt-24 py-16 sm:py-24 border-y border-white/5 bg-[#070a12] overflow-hidden">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <Reveal>
            <div className="mb-12 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
              <div>
                <span className="text-[0.7rem] font-medium uppercase tracking-[0.2em] text-blue-500">{t.portfolioHome.label}</span>
                <h2 className="mt-4 font-display text-3xl sm:text-4xl font-semibold text-brand-cream">{t.portfolioHome.title}</h2>
              </div>
              <Link href="/portafolio" className="group inline-flex items-center gap-2 text-sm font-medium text-gray-400 transition-colors hover:text-brand-cream">
                {t.portfolioHome.viewAll}
                <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
              </Link>
            </div>
          </Reveal>

          {/* CARRUSEL 1: Identidad */}
          <div className="relative mb-12">
            <button onClick={scrollPrev1} className="absolute left-0 top-1/2 -translate-y-1/2 z-20 hidden md:flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-[#0a0f18]/80 backdrop-blur-md text-brand-cream transition-all hover:bg-[#0a0f18] hover:scale-110 -ml-4 lg:-ml-6" aria-label="Anterior">
              <ChevronLeft className="h-6 w-6" />
            </button>

            <div className="overflow-hidden cursor-grab active:cursor-grabbing py-10" ref={emblaRef1}>
              <div className="flex touch-pan-y">
                {clients.map((client, index) => {
                  const cover = language === 'en' && client.cover_image_en ? client.cover_image_en : client.cover_image;
                  const gallery = language === 'en' && (client.gallery_images_en?.length ?? 0) > 0 ? client.gallery_images_en : client.gallery_images;
                  return (
                    <div key={client.id} className="flex-[0_0_85%] sm:flex-[0_0_60%] lg:flex-[0_0_45%] px-2 sm:px-4">
                      <button
                        onClick={() => setSelectedGallery({ title: L(client.title, client.title_en), images: gallery || [] })}
                        className={`w-full text-left group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-brand-cream shadow-lg transition-all duration-500 ease-in-out ${
                          index === selectedIndex ? "scale-100 opacity-100 z-10 relative" : "scale-90 opacity-50"
                        }`}
                      >
                        <div className="relative aspect-[4/3] w-full overflow-hidden bg-neutral-100 border-b border-black/10">
                          <img src={cover || ''} alt={L(client.title, client.title_en)} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                        </div>
                        <div className="flex flex-col p-6">
                          <span className="text-[0.65rem] font-semibold uppercase tracking-wider text-blue-600 mb-2">{L(client.pretitle, client.pretitle_en)}</span>
                          <h3 className="font-display text-xl font-semibold text-neutral-900 group-hover:text-blue-600 transition-colors">{L(client.title, client.title_en)}</h3>
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <button onClick={scrollNext1} className="absolute right-0 top-1/2 -translate-y-1/2 z-20 hidden md:flex h-12 w-12 items-center justify-center rounded-full border border-white/10 bg-[#0a0f18]/80 backdrop-blur-md text-brand-cream transition-all hover:bg-[#0a0f18] hover:scale-110 -mr-4 lg:-mr-6" aria-label="Siguiente">
              <ChevronRight className="h-6 w-6" />
            </button>
          </div>

          {/* CARRUSEL 2: Audiovisual */}
          <div className="relative mt-8 max-w-5xl mx-auto">
            <button onClick={scrollPrev2} className="absolute left-0 top-1/2 -translate-y-1/2 z-20 hidden md:flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#0a0f18]/80 backdrop-blur-md text-brand-cream transition-all hover:bg-[#0a0f18] hover:scale-110 -ml-6 lg:-ml-8" aria-label="Video Anterior">
              <ChevronLeft className="h-5 w-5" />
            </button>

            <div className="overflow-hidden cursor-grab active:cursor-grabbing" ref={emblaRef2}>
              <div className="flex -ml-4">
                {videos.map((video) => {
                  const cover = language === 'en' && video.cover_image_en ? video.cover_image_en : video.cover_image;
                  return (
                    <div key={video.id} className="flex-[0_0_100%] md:flex-[0_0_50%] pl-4">
                      <a href={video.youtube_url || '#'} target="_blank" rel="noopener noreferrer" className="group flex flex-col overflow-hidden rounded-xl border border-white/10 bg-brand-cream shadow-sm transition-all duration-300 hover:shadow-xl hover:-translate-y-1">
                        <div className="relative aspect-video w-full overflow-hidden bg-neutral-100 border-b border-black/10">
                          <img src={cover || ''} alt={L(video.title, video.title_en)} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div className="flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/40 backdrop-blur-md text-brand-cream transition-transform duration-300 group-hover:scale-110">
                              <Play className="h-4 w-4 ml-0.5" fill="currentColor" />
                            </div>
                          </div>
                        </div>
                        <div className="flex flex-col p-4">
                          <span className="text-[0.55rem] font-semibold uppercase tracking-wider text-blue-600 mb-1">{L(video.pretitle, video.pretitle_en)}</span>
                          <h3 className="font-display text-base font-semibold text-neutral-900 group-hover:text-blue-600 transition-colors">{L(video.title, video.title_en)}</h3>
                        </div>
                      </a>
                    </div>
                  );
                })}
              </div>
            </div>

            <button onClick={scrollNext2} className="absolute right-0 top-1/2 -translate-y-1/2 z-20 hidden md:flex h-10 w-10 items-center justify-center rounded-full border border-white/10 bg-[#0a0f18]/80 backdrop-blur-md text-brand-cream transition-all hover:bg-[#0a0f18] hover:scale-110 -mr-6 lg:-mr-8" aria-label="Video Siguiente">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        </div>
      </section>

      {selectedGallery && (
        <div className="fixed inset-0 z-[100] bg-neutral-950/95 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-300">
          <div className="sticky top-0 w-full flex justify-between items-center p-4 sm:p-6 bg-neutral-950/80 backdrop-blur-md z-10 border-b border-white/10">
            <h2 className="text-white font-display text-xl sm:text-2xl font-semibold truncate pr-4">{selectedGallery.title}</h2>
            <button onClick={() => setSelectedGallery(null)} className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors">
              <X className="h-6 w-6" />
            </button>
          </div>
          <div className="max-w-5xl mx-auto flex flex-col gap-0 pb-20">
            {selectedGallery.images.length === 0 ? (
              <div className="text-center text-gray-400 py-20">No hay imágenes en este proyecto.</div>
            ) : (
              selectedGallery.images.map((img, i) => (
                <img key={i} src={img} alt={`${selectedGallery.title} - ${i}`} className="w-full h-auto block" />
              ))
            )}
          </div>
        </div>
      )}
    </>
  );
}