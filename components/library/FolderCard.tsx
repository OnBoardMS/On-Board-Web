// components/library/FolderCard.tsx
"use client";

import { Folder, Clock, Share2, Trash2 } from "lucide-react";
import { formatDateTimeMDY } from "@/utils/formatDate";
import type { LibraryFolder } from "@/utils/library";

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
  onShare: () => void;
  onDelete: () => void;
};

/** Tarjeta de carpeta: se abre con clic y recibe archivos o carpetas arrastrados. */
export default function FolderCard({ folder, canManage, isHover, onOpen, onDragStart, onDragEnter, onDragLeave, onDrop, onShare, onDelete }: Props) {
  const highlighted = isHover && canManage;

  return (
    <div
      onClick={onOpen}
      draggable={canManage}
      onDragStart={onDragStart}
      onDragEnter={(e) => { if (canManage) { e.preventDefault(); onDragEnter(); } }}
      onDragLeave={(e) => { if (e.currentTarget.contains(e.relatedTarget as Node)) return; onDragLeave(); }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      className={`relative overflow-hidden bg-[#19212f] rounded-2xl p-5 border cursor-pointer flex items-center gap-4 transition-all group ${highlighted ? 'border-blue-500 scale-[1.02] shadow-lg shadow-blue-500/20' : 'border-white/5 hover:border-blue-500/50'}`}
    >
      {/* Efecto de llenado: degradado que sube cuando arrastras algo encima */}
      {highlighted && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-2xl">
          <div className="absolute inset-x-0 bottom-0 w-full bg-gradient-to-t from-blue-500/50 via-blue-500/20 to-transparent animate-fill-up" />
        </div>
      )}

      <div className="relative z-10 flex items-center gap-4 w-full">
        <Folder className={`h-10 w-10 shrink-0 transition-colors ${highlighted ? 'text-blue-400 fill-blue-400/40' : 'text-blue-400 fill-blue-400/20'}`} />
        <div className="overflow-hidden flex-1">
          <h3 className="text-brand-cream font-medium line-clamp-1">{folder.name}</h3>
          <p className="text-xs text-gray-500 mt-1 flex items-center gap-1 select-none">
            <Clock className="h-3 w-3" /> {formatDateTimeMDY(folder.updated_at || folder.created_at)}
          </p>
        </div>
        {canManage && (
          <div className="flex gap-1 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity relative z-20">
            <button
              onClick={(e) => { e.stopPropagation(); onShare(); }}
              className="p-1.5 text-gray-500 hover:text-blue-400"
              title="Compartir"
            >
              <Share2 className="h-4 w-4" />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
              className="p-1.5 text-gray-500 hover:text-red-400"
              title="Eliminar"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
