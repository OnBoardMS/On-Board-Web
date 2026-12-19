// components/library/FileCard.tsx
"use client";

import { FileText, Image as ImageIcon, Trash2, Download, User, Clock, Lock, Share2 } from "lucide-react";
import { formatDateTimeMDY } from "@/utils/formatDate";
import type { LibraryFile } from "@/utils/library";
import { usePanelT } from "@/hooks/usePanelT";

type Props = {
  file: LibraryFile;
  /** URL firmada de la miniatura (o del original, para quien gestiona la biblioteca). */
  previewUrl?: string;
  canManage: boolean;
  onDragStart: (e: React.DragEvent) => void;
  /** Arrastre con el dedo (celular). */
  onTouchStart?: (e: React.TouchEvent) => void;
  /** Este archivo es el que se está arrastrando con el dedo. */
  isDragging?: boolean;
  onView: () => void;
  onShare: () => void;
  onDownload: () => void;
  onDelete: () => void;
};

/** Tarjeta de archivo: vista previa, datos y acciones (compartir, descargar, eliminar). */
/** Extensión del archivo (PDF, PNG, JPG…). El nombre guardado puede no traerla; la ruta del archivo sí. */
function fileExtension(file: LibraryFile): string | null {
  const fromPath = (s?: string | null) => s?.split('?')[0].match(/\.([a-z0-9]{1,6})$/i)?.[1];
  const ext = fromPath(file.file_url) || fromPath(file.name);
  if (ext) return ext.toUpperCase();
  const sub = file.file_type?.split('/')[1];
  return sub && sub.length <= 5 ? sub.toUpperCase() : null;
}

export default function FileCard({ file, previewUrl, canManage, onDragStart, onTouchStart, isDragging, onView, onShare, onDownload, onDelete }: Props) {
  const isImage = file.file_type?.includes('image');
  const { t } = usePanelT();
  const L = t.library;

  return (
    <div
      draggable={canManage}
      onDragStart={onDragStart}
      onTouchStart={onTouchStart}
      className={`${canManage ? 'select-none [-webkit-touch-callout:none]' : ''} ${isDragging ? 'opacity-40' : ''} bg-panel-surface rounded-2xl shadow-card hover:shadow-card-hover hover:-translate-y-0.5 overflow-hidden flex flex-col group transition-[box-shadow,transform] duration-200 ease-out cursor-pointer`}
    >
      <div className="relative aspect-video bg-panel-bg flex items-center justify-center overflow-hidden" onClick={() => canManage && onView()}>
        {isImage && previewUrl ? (
          <img src={previewUrl} alt={file.name} className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500 ease-out pointer-events-none" />
        ) : isImage ? (
          // Aún sin miniatura (o formato que el navegador no puede reducir)
          <ImageIcon className="h-10 w-10 text-panel-dim pointer-events-none" strokeWidth={1.5} />
        ) : (
          <FileText className="h-10 w-10 text-panel-dim pointer-events-none" strokeWidth={1.5} />
        )}
        {!canManage && (
          <div className="absolute inset-0 bg-panel-bg/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <Lock className="h-7 w-7 text-white/80" />
          </div>
        )}
        <div className="absolute top-2 right-2 flex gap-1 rounded-xl bg-panel-bg/75 backdrop-blur-sm p-1 ring-1 ring-white/10 opacity-100 md:opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
          {canManage && (
            <button
              onClick={(e) => { e.stopPropagation(); onShare(); }}
              className="p-1.5 hover:bg-white/10 text-white rounded-lg transition-colors"
              title={L.share} aria-label={L.share}
            >
              <Share2 className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); onDownload(); }}
            className="p-1.5 hover:bg-white/10 text-white rounded-lg transition-colors"
            title={L.download} aria-label={L.download}
          >
            <Download className="h-4 w-4" />
          </button>
          {canManage && (
            <button
              onClick={(e) => { e.stopPropagation(); onDelete(); }}
              className="p-1.5 hover:bg-state-danger/20 text-state-danger rounded-lg transition-colors"
              title={L.remove} aria-label={L.remove}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      <div className="p-3.5 sm:p-4 flex flex-col flex-grow">
        <h3 className="text-brand-cream font-semibold text-[14px] line-clamp-1 mb-1" title={file.name}>{file.name}</h3>
        <p className="text-[11.5px] text-panel-dim mb-2.5 flex items-center gap-1 select-none tabular-nums">
          <Clock className="h-3 w-3" /> {formatDateTimeMDY(file.updated_at || file.created_at)}
        </p>
        <div className="flex items-center gap-1.5 text-[11.5px] text-blue-400 mb-3 bg-blue-500/10 w-fit max-w-full px-2 py-1 rounded-md select-none truncate">
          <User className="h-3 w-3" />
          {file.uploader ? `${file.uploader.first_name} ${file.uploader.last_name}` : L.system}
        </div>
        <div className="mt-auto pt-3 border-t border-panel-line flex items-center justify-between text-[11.5px] text-panel-muted select-none tabular-nums">
          <span className="flex items-center min-w-0 mr-2">
            {isImage ? <ImageIcon className="h-3 w-3 mr-1 shrink-0" /> : <FileText className="h-3 w-3 mr-1 shrink-0" />}
            <span className="truncate">{fileExtension(file) || L.fileFallback}</span>
          </span>
          <span className="shrink-0">{(file.size / 1024 / 1024).toFixed(1)} MB</span>
        </div>
      </div>
    </div>
  );
}
