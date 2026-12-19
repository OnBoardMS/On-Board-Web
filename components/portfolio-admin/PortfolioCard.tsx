// components/portfolio-admin/PortfolioCard.tsx
"use client";

import { ArrowDown, ArrowUp, GripVertical, ImageIcon, Pencil, Trash2 } from "lucide-react";
import type { PortfolioItem } from "@/utils/portfolio";
import { usePanelT } from "@/hooks/usePanelT";

type Props = {
  item: PortfolioItem;
  index: number;
  highlighted: boolean;
  style: React.CSSProperties;
  onEdit: () => void;
  onDelete: () => void;
  /** Celular: mover un lugar antes / después. Sin función = está en el borde. */
  onMoveUp?: () => void;
  onMoveDown?: () => void;
};

/** Contenido de la tarjeta (el div que se desliza). Los eventos de arrastre van en el wrapper del padre. */
export default function PortfolioCard({ item, index, highlighted, style, onEdit, onDelete, onMoveUp, onMoveDown }: Props) {
  const { t } = usePanelT();
  const PF = t.portfolio;
  return (
    <div
      style={style}
      className={`bg-panel-surface rounded-2xl overflow-hidden group cursor-grab active:cursor-grabbing transition-shadow duration-150 ${
        highlighted ? 'shadow-card-hover ring-2 ring-blue-400' : 'shadow-card hover:shadow-card-hover'
      }`}
    >
      <div className="relative aspect-video bg-panel-bg">
        {item.cover_image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.cover_image} alt="" className="w-full h-full object-cover pointer-events-none" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-panel-dim">
            <ImageIcon className="h-8 w-8" />
          </div>
        )}
        <div className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 rounded-lg bg-panel-bg/80 backdrop-blur-sm px-2 py-1 text-xs font-semibold text-brand-cream tabular-nums">
          <GripVertical className="h-3 w-3 text-panel-muted" /> {index + 1}
        </div>

        {/* Computadora: acciones al pasar el mouse */}
        <div className="absolute inset-0 hidden md:flex items-center justify-center gap-3 bg-panel-bg/65 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150">
          <button onClick={onEdit} aria-label={PF.editAria} className="panel-btn-primary h-11 w-11 p-0"><Pencil className="h-[18px] w-[18px]" /></button>
          <button onClick={onDelete} aria-label={PF.deleteAria} className="panel-btn-danger h-11 w-11 p-0"><Trash2 className="h-[18px] w-[18px]" /></button>
        </div>
      </div>

      <div className="p-5">
        <div className="flex items-center gap-2 mb-1">
          <p className="text-[12.5px] font-semibold text-blue-400 truncate">{item.pretitle || PF.noPretitle}</p>
          {item.title_en && <span className="shrink-0 rounded-md bg-state-ok/[0.12] px-1.5 py-0.5 text-[10px] font-bold text-state-ok">EN</span>}
        </div>
        <h3 className="font-display text-[17px] font-bold tracking-[-0.01em] text-brand-cream mb-1.5 line-clamp-1">{item.title}</h3>
        <p className="text-sm text-panel-muted line-clamp-2">{item.description || PF.noDescription}</p>

        {/* Celular: acciones siempre visibles (no hay "pasar el mouse") */}
        <div className="md:hidden mt-4 pt-3 border-t border-panel-line flex items-center gap-2">
          <div className="mr-auto flex items-center gap-1 rounded-xl bg-panel-bg p-1 ring-1 ring-panel-line" role="group" aria-label={PF.changeOrder}>
            <button onClick={onMoveUp} disabled={!onMoveUp} aria-label={PF.moveBefore} className="panel-icon-btn h-9 w-9 text-brand-cream/85 disabled:opacity-30 disabled:pointer-events-none"><ArrowUp className="h-4 w-4" /></button>
            <button onClick={onMoveDown} disabled={!onMoveDown} aria-label={PF.moveAfter} className="panel-icon-btn h-9 w-9 text-brand-cream/85 disabled:opacity-30 disabled:pointer-events-none"><ArrowDown className="h-4 w-4" /></button>
          </div>
          <button onClick={onEdit} aria-label={PF.editAria} className="panel-icon-btn h-9 w-9 hover:text-blue-400"><Pencil className="h-4 w-4" /></button>
          <button onClick={onDelete} aria-label={PF.deleteAria} className="panel-icon-btn h-9 w-9 hover:text-state-danger"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>
    </div>
  );
}
