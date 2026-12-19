// components/portfolio-admin/PortfolioCard.tsx
"use client";

import { Pencil, Trash2 } from "lucide-react";
import type { PortfolioItem } from "@/utils/portfolio";

type Props = {
  item: PortfolioItem;
  index: number;
  highlighted: boolean;
  style: React.CSSProperties;
  onEdit: () => void;
  onDelete: () => void;
};

/** Contenido de la tarjeta (el div que se desliza). Los eventos de arrastre van en el wrapper del padre. */
export default function PortfolioCard({ item, index, highlighted, style, onEdit, onDelete }: Props) {
  return (
    <div
      style={style}
      className={`bg-[#19212f] rounded-3xl overflow-hidden border group cursor-grab active:cursor-grabbing ${
        highlighted ? 'border-blue-500' : 'border-white/5 hover:border-blue-500/30'
      }`}
    >
      <div className="relative aspect-video bg-black/50">
        {item.cover_image && <img src={item.cover_image} className="w-full h-full object-cover pointer-events-none" />}
        <div className="absolute top-2 left-2 px-2 py-1 bg-black/70 rounded-md text-xs text-white font-medium">
          #{index + 1}
        </div>
        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 backdrop-blur-sm">
          <button onClick={onEdit} className="p-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl"><Pencil className="h-5 w-5" /></button>
          <button onClick={onDelete} className="p-3 bg-red-600 hover:bg-red-500 text-white rounded-xl"><Trash2 className="h-5 w-5" /></button>
        </div>
      </div>
      <div className="p-5">
        <div className="flex items-center gap-2 mb-1">
          <p className="text-xs font-bold text-blue-400 uppercase tracking-wider">{item.pretitle || 'Sin pretítulo'}</p>
          {item.title_en && <span className="text-[9px] bg-green-500/10 text-green-400 px-1.5 py-0.5 rounded">EN</span>}
        </div>
        <h3 className="text-lg font-bold text-brand-cream mb-2 line-clamp-1">{item.title}</h3>
        <p className="text-sm text-gray-400 line-clamp-2">{item.description || 'Sin descripción'}</p>
      </div>
    </div>
  );
}
