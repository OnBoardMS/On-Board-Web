// components/library/FileCard.tsx
"use client";

import { FileText, Image as ImageIcon, Trash2, Download, User, Clock, Lock, Share2 } from "lucide-react";
import { formatDateTimeMDY } from "@/utils/formatDate";
import type { LibraryFile } from "@/utils/library";

type Props = {
  file: LibraryFile;
  /** URL firmada de la miniatura (o del original, para quien gestiona la biblioteca). */
  previewUrl?: string;
  canManage: boolean;
  onDragStart: (e: React.DragEvent) => void;
  onView: () => void;
  onShare: () => void;
  onDownload: () => void;
  onDelete: () => void;
};

/** Tarjeta de archivo: vista previa, datos y acciones (compartir, descargar, eliminar). */
export default function FileCard({ file, previewUrl, canManage, onDragStart, onView, onShare, onDownload, onDelete }: Props) {
  const isImage = file.file_type?.includes('image');

  return (
    <div
      draggable={canManage}
      onDragStart={onDragStart}
      className="bg-[#19212f] rounded-2xl border border-white/5 shadow-lg overflow-hidden flex flex-col group hover:border-blue-500/50 transition-all cursor-pointer"
    >
      <div className="relative aspect-video bg-[#0f1520] flex items-center justify-center overflow-hidden" onClick={() => canManage && onView()}>
        {isImage && previewUrl ? (
          <img src={previewUrl} alt={file.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 pointer-events-none" />
        ) : isImage ? (
          // Aún sin miniatura (o formato que el navegador no puede reducir)
          <ImageIcon className="h-12 w-12 text-gray-600 pointer-events-none" />
        ) : (
          <FileText className="h-12 w-12 text-gray-600 pointer-events-none" />
        )}
        {!canManage && (
          <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <Lock className="h-8 w-8 text-white/80" />
          </div>
        )}
        <div className="absolute top-2 right-2 flex gap-1.5 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
          {canManage && (
            <button
              onClick={(e) => { e.stopPropagation(); onShare(); }}
              className="p-2 bg-blue-600/90 hover:bg-blue-600 text-white rounded-lg backdrop-blur-sm"
              title="Compartir"
            >
              <Share2 className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onDownload(); }}
            className="p-2 bg-blue-600/90 hover:bg-blue-600 text-white rounded-lg backdrop-blur-sm"
            title="Descargar"
          >
            <Download className="h-4 w-4" />
          </button>
          {canManage && (
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
              className="p-2 bg-red-500/80 hover:bg-red-500 text-white rounded-lg backdrop-blur-sm"
              title="Eliminar"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="p-4 flex flex-col flex-grow">
        <h3 className="text-brand-cream font-medium text-sm line-clamp-1 mb-1">{file.name}</h3>
        <p className="text-[0.65rem] text-gray-500 mb-2 flex items-center gap-1 select-none">
          <Clock className="h-3 w-3" /> {formatDateTimeMDY(file.updated_at || file.created_at)}
        </p>
        <div className="flex items-center gap-1.5 text-[0.7rem] text-blue-400/80 mb-2 bg-blue-500/5 w-fit px-2 py-1 rounded-md select-none">
          <User className="h-3 w-3" />
          {file.uploader ? `${file.uploader.first_name} ${file.uploader.last_name}` : 'Sistema'}
        </div>
        <div className="mt-auto flex items-center justify-between text-xs text-gray-500 select-none">
          <span className="capitalize flex items-center">
            {isImage ? <ImageIcon className="h-3 w-3 mr-1" /> : <FileText className="h-3 w-3 mr-1" />}
            {file.file_type?.split('/')[1] || 'Archivo'}
          </span>
          <span>{(file.size / 1024 / 1024).toFixed(1)} MB</span>
        </div>
      </div>
    </div>
  );
}
