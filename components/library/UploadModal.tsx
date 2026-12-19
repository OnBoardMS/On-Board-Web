// components/library/UploadModal.tsx
"use client";

import { useRef, useState } from "react";
import { X, Plus, FileText } from "lucide-react";
import { usePanelT } from "@/hooks/usePanelT";

export type UploadItem = { file: File; name: string };

type Props = {
  /** Carpeta de destino, o null si es la raíz. */
  folderName: string | null;
  uploading: boolean;
  progress: number;
  onClose: () => void;
  onUpload: (items: UploadItem[]) => void;
};

/** Modal "Subir archivos": cola editable (nombre de cada archivo) y barra de progreso. Se monta al abrirse. */
export default function UploadModal({ folderName, uploading, progress, onClose, onUpload }: Props) {
  const [queue, setQueue] = useState<UploadItem[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { t } = usePanelT();
  const L = t.library;

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files).map(file => ({ file, name: file.name.split('.')[0] }));
      setQueue(prev => [...prev, ...newFiles]);
    }
  };

  const renameItem = (index: number, name: string) =>
    setQueue(prev => prev.map((item, i) => (i === index ? { ...item, name } : item)));

  const removeItem = (index: number) => setQueue(prev => prev.filter((_, i) => i !== index));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (queue.length === 0) return;
    onUpload(queue);
  };

  return (
    <div className="panel-overlay z-50">
      <div className="panel-modal w-full max-w-lg p-6 sm:p-8 relative max-h-[90vh] overflow-y-auto">
        <button disabled={uploading} onClick={onClose} aria-label={t.common.close} className="panel-icon-btn absolute top-5 right-5 disabled:opacity-50"><X className="h-5 w-5" /></button>
        <h2 className="text-xl sm:text-2xl font-display font-bold tracking-[-0.02em] text-brand-cream mb-6 pr-10">{L.uploadTo(folderName ?? L.root)}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div onClick={() => !uploading && fileInputRef.current?.click()} className={`border border-dashed border-panel-line2 rounded-2xl p-8 text-center transition-colors bg-panel-bg/60 group/drop ${uploading ? 'opacity-50 cursor-not-allowed' : 'hover:border-blue-400/70 cursor-pointer'}`}>
            <div className="text-panel-muted select-none">
              <span className="mx-auto mb-3 grid h-11 w-11 place-items-center rounded-xl bg-blue-500/10 ring-1 ring-blue-400/20 text-blue-400"><Plus className="h-5 w-5" /></span>
              <p className="text-sm">{L.pickFiles}</p>
            </div>
          </div>
          <input type="file" multiple ref={fileInputRef} onChange={handleFileSelect} className="hidden" disabled={uploading} />
          {queue.length > 0 && !uploading && (
            <div className="space-y-3 mt-6">
              <p className="text-sm text-panel-muted font-medium select-none">{L.queue(queue.length)}</p>
              <div className="max-h-[200px] overflow-y-auto pr-2 space-y-2">
                {queue.map((item, index) => (
                  <div key={index} className="flex items-center gap-3 bg-panel-bg/60 p-3 rounded-xl ring-1 ring-panel-line">
                    <FileText className="h-5 w-5 text-blue-400 shrink-0" />
                    <input type="text" value={item.name} onChange={(e) => renameItem(index, e.target.value)} className="flex-1 min-w-0 bg-transparent border-none text-sm text-brand-cream focus:outline-none rounded focus-visible:ring-1 focus-visible:ring-blue-400/60" />
                    <button type="button" onClick={() => removeItem(index)} aria-label={L.removeFromQueue} className="text-panel-dim hover:text-state-danger rounded-md"><X className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            </div>
          )}
          {uploading && (
            <div className="mt-6 space-y-2">
              <div className="flex justify-between text-xs text-panel-muted select-none tabular-nums"><span>{L.uploading}</span><span>{progress}%</span></div>
              <div className="w-full bg-panel-bg rounded-full h-2 overflow-hidden ring-1 ring-panel-line">
                <div className="bg-blue-400 h-2 rounded-full transition-[width] duration-300 ease-out" style={{ width: `${progress}%` }}></div>
              </div>
            </div>
          )}
          <button disabled={queue.length === 0 || uploading} type="submit" className="panel-btn-primary w-full mt-6 py-3.5">
            {uploading ? L.uploadingFiles : L.uploadAll}
          </button>
        </form>
      </div>
    </div>
  );
}
