// components/library/FolderCard.tsx
"use client";

import { Folder, Clock, Share2, Trash2 } from "lucide-react";
import { formatDateTimeMDY } from "@/utils/formatDate";
import type { LibraryFolder } from "@/utils/library";
import { usePanelT } from "@/hooks/usePanelT";

type Props = {
  folder: LibraryFolder;
  canManage: boolean;
  /** Se está arrastrando algo encima de esta carpeta. */
  isHover: boolean;
  onOpen: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnter: () => void;
  onDragLeave: () => void;
  onDrop: (e: React.DragEvent) => void;
  /** Arrastre con el dedo (celular). */
  onTouchStart?: (e: React.TouchEvent) => void;
  /** Esta carpeta es la que se está arrastrando con el dedo. */
  isDragging?: boolean;
  onShare: () => void;
  onDelete: () => void;
};

/** Tarjeta de carpeta: se abre con clic y recibe archivos o carpetas arrastrados. */
export default function FolderCard({ folder, canManage, isHover, onOpen, onDragStart, onDragEnter, onDragLeave, onDrop, onTouchStart, isDragging, onShare, onDelete }: Props) {
  const highlighted = isHover && canManage;
  const { t } = usePanelT();
  const L = t.library;

  return (
    <div
      onClick={onOpen}
      draggable={canManage}
      onDragStart={onDragStart}
      onDragEnter={(e) => { if (canManage) { e.preventDefault(); onDragEnter(); } }}
      onDragLeave={(e) => { if (e.currentTarget.contains(e.relatedTarget as Node)) return; onDragLeave(); }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      onTouchStart={onTouchStart}
      data-drop-folder={folder.id}
      className={`${canManage ? 'select-none [-webkit-touch-callout:none]' : ''} ${isDragging ? 'opacity-40' : ''} relative overflow-hidden bg-panel-surface rounded-2xl p-4 cursor-pointer flex items-center gap-4 transition-[box-shadow,transform] duration-200 ease-out group ${highlighted ? 'scale-[1.02] shadow-card-hover' : 'shadow-card hover:shadow-card-hover'}`}
    >
      {/* Efecto de llenado: degradado que sube cuando arrastras algo encima */}
      {highlighted && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-2xl">
          <div className="absolute inset-x-0 bottom-0 w-full bg-gradient-to-t from-blue-500/50 via-blue-500/20 to-transparent animate-fill-up" />
        </div>
      )}

      <div className="relative z-10 flex items-center gap-4 w-full">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-500/10 ring-1 ring-blue-400/20">
          <Folder className={`h-5 w-5 transition-colors ${highlighted ? 'text-blue-300 fill-blue-400/50' : 'text-blue-400 fill-blue-400/25'}`} />
        </span>
        <div className="overflow-hidden flex-1">
          <h3 className="text-brand-cream font-semibold line-clamp-1">{folder.name}</h3>
          <p className="text-xs text-panel-dim mt-0.5 flex items-center gap-1 select-none tabular-nums">
            <Clock className="h-3 w-3" /> {formatDateTimeMDY(folder.updated_at || folder.created_at)}
          </p>
        </div>
        {canManage && (
          <div className="flex gap-1 opacity-100 md:opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity relative z-20">
            <button
              onClick={(e) => { e.stopPropagation(); onShare(); }}
              className="panel-icon-btn hover:text-blue-400"
              title={L.share} aria-label={L.shareFolder}
            >
              <Share2 className="h-4 w-4" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
              className="panel-icon-btn hover:text-state-danger"
              title={L.remove} aria-label={L.removeFolder}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
