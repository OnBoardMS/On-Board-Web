// components/PortfolioGalleryModal.tsx
"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Loader2 } from "lucide-react";

interface Props {
  title: string;
  images: string[];
  onClose: () => void;
}

export function PortfolioGalleryModal({ title, images, onClose }: Props) {
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setLoaded(false);
    if (images.length === 0) { setLoaded(true); return; }
    let count = 0;
    const total = images.length;
    images.forEach(src => {
      const img = new Image();
      const done = () => {
        count++;
        if (count === total) setLoaded(true);
      };
      img.onload = done;
      img.onerror = done;
      img.src = src;
    });
  }, [images]);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = 'auto'; };
  }, []);

  // Se monta directo en <body>: dentro de Trabajos recientes quedaba atrapada debajo de la sección
  // Páginas web y de la barra de navegación (que van en capas superiores).
  return createPortal(
    <div className="fixed inset-0 z-[100] bg-neutral-950/95 backdrop-blur-sm overflow-y-auto animate-in fade-in duration-300">
      <div className="sticky top-0 w-full flex justify-between items-center p-4 sm:p-6 bg-neutral-950/80 backdrop-blur-md z-10 border-b border-white/10">
        <h2 className="text-white font-display text-xl sm:text-2xl font-semibold truncate pr-4">{title}</h2>
        <button onClick={onClose} className="p-2 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors">
          <X className="h-6 w-6" />
        </button>
      </div>
      {!loaded ? (
        <div className="flex justify-center py-24">
          <Loader2 className="h-10 w-10 text-blue-500 animate-spin" />
        </div>
      ) : (
        <div className="max-w-5xl mx-auto flex flex-col gap-0 pb-20">
          {images.map((img, i) => (
            <img key={i} src={img} alt={`${title} - ${i}`} className="w-full h-auto block" />
          ))}
        </div>
      )}
    </div>,
    document.body
  );
}