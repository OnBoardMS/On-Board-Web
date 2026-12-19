// components/FileViewerModal.tsx
"use client";

import { useEffect, useState } from "react";
import { X, ChevronLeft, ChevronRight, Download, FileText } from "lucide-react";
import { usePanelT } from "@/hooks/usePanelT";

export type ViewerResource = {
  id: string;
  name: string;
  file_url: string;
  file_type: string | null;
};

interface Props {
  resources: ViewerResource[];
  initialIndex: number;
  onClose: () => void;
  onDownload: (resource: ViewerResource) => void;
}

export function FileViewerModal({ resources, initialIndex, onClose, onDownload }: Props) {
  const [index, setIndex] = useState(initialIndex);
  const { t } = usePanelT();
  const resource = resources[index];

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft') setIndex(i => Math.max(0, i - 1));
      if (e.key === 'ArrowRight') setIndex(i => Math.min(resources.length - 1, i + 1));
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [resources.length, onClose]);

  if (!resource) return null;

  const isImage = resource.file_type?.includes('image');
  const isVideo = resource.file_type?.includes('video');

  return (
    <div className="fixed inset-0 z-[100] bg-panel-bg/95 backdrop-blur-sm flex items-center justify-center p-4" style={{ animation: "panel-fade 180ms ease-out both" }}>
      <button onClick={onClose} aria-label={t.common.close} className="absolute top-4 right-4 z-20 p-2 bg-panel-raised ring-1 ring-panel-line2 hover:bg-panel-hover rounded-full text-white transition-colors">
        <X className="h-5 w-5" />
      </button>

      <div className="absolute top-4 left-4 z-20 px-3.5 py-2 bg-panel-raised/90 ring-1 ring-panel-line rounded-xl backdrop-blur-md">
        <p className="text-white text-sm font-medium truncate max-w-xs">{resource.name}</p>
        <p className="text-panel-muted text-xs tabular-nums">{index + 1} / {resources.length}</p>
      </div>

      {index > 0 && (
        <button onClick={() => setIndex(i => i - 1)} aria-label={t.viewer.previous} className="absolute left-4 top-1/2 -translate-y-1/2 z-20 p-3 bg-panel-raised ring-1 ring-panel-line2 hover:bg-panel-hover rounded-full text-white transition-colors">
          <ChevronLeft className="h-6 w-6" />
        </button>
      )}
      {index < resources.length - 1 && (
        <button onClick={() => setIndex(i => i + 1)} aria-label={t.viewer.next} className="absolute right-4 top-1/2 -translate-y-1/2 z-20 p-3 bg-panel-raised ring-1 ring-panel-line2 hover:bg-panel-hover rounded-full text-white transition-colors">
          <ChevronRight className="h-6 w-6" />
        </button>
      )}

      <div className="max-w-6xl max-h-[90vh] w-full flex items-center justify-center">
        {isImage ? (
          <img src={resource.file_url} alt={resource.name} className="max-w-full max-h-[90vh] object-contain rounded-lg" />
        ) : isVideo ? (
          <video src={resource.file_url} controls autoPlay className="max-w-full max-h-[90vh] rounded-lg" />
        ) : (
          <div className="panel-modal p-12 text-center max-w-md">
            <FileText className="h-14 w-14 text-panel-dim mx-auto mb-4" strokeWidth={1.5} />
            <p className="text-brand-cream font-medium mb-2">{resource.name}</p>
            <p className="text-panel-muted text-xs mb-4">{t.viewer.noPreview}</p>
            <button onClick={() => onDownload(resource)} className="panel-btn-primary">
              <Download className="h-4 w-4" /> {t.library.download}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}