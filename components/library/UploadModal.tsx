// components/library/UploadModal.tsx
"use client";

import { useRef, useState } from "react";
import { X, Plus, FileText } from "lucide-react";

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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#19212f] w-full max-w-lg rounded-3xl border border-white/10 shadow-2xl p-8 relative max-h-[90vh] overflow-y-auto">
        <button disabled={uploading} onClick={onClose} className="absolute top-6 right-6 text-gray-400 hover:text-white disabled:opacity-50"><X className="h-5 w-5" /></button>
        <h2 className="text-2xl font-display font-semibold text-brand-cream mb-6">Subir a {folderName ?? "Biblioteca"}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div onClick={() => !uploading && fileInputRef.current?.click()} className={`border-2 border-dashed border-white/20 rounded-2xl p-8 text-center transition-colors bg-[#070a12] ${uploading ? 'opacity-50 cursor-not-allowed' : 'hover:border-blue-500 cursor-pointer'}`}>
            <div className="text-gray-400 select-none">
              <Plus className="h-8 w-8 mx-auto mb-2" />
              <p className="text-sm">Haz clic para seleccionar uno o varios archivos</p>
            </div>
          </div>
          <input type="file" multiple ref={fileInputRef} onChange={handleFileSelect} className="hidden" disabled={uploading} />
          {queue.length > 0 && !uploading && (
            <div className="space-y-3 mt-6">
              <p className="text-sm text-gray-400 font-medium select-none">Archivos en cola ({queue.length})</p>
              <div className="max-h-[200px] overflow-y-auto pr-2 space-y-2">
                {queue.map((item, index) => (
                  <div key={index} className="flex items-center gap-3 bg-[#070a12] p-3 rounded-xl border border-white/5">
                    <FileText className="h-5 w-5 text-blue-400 shrink-0" />
                    <input type="text" value={item.name} onChange={(e) => renameItem(index, e.target.value)} className="flex-1 bg-transparent border-none text-sm text-brand-cream focus:outline-none" />
                    <button type="button" onClick={() => removeItem(index)} className="text-gray-500 hover:text-red-400"><X className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            </div>
          )}
          {uploading && (
            <div className="mt-6 space-y-2">
              <div className="flex justify-between text-xs text-gray-400 select-none"><span>Subiendo...</span><span>{progress}%</span></div>
              <div className="w-full bg-[#070a12] rounded-full h-2.5 overflow-hidden border border-white/5">
                <div className="bg-blue-500 h-2.5 rounded-full transition-all" style={{ width: `${progress}%` }}></div>
              </div>
            </div>
          )}
          <button disabled={queue.length === 0 || uploading} type="submit" className="w-full mt-6 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-4 rounded-xl transition-colors disabled:opacity-50">
            {uploading ? "Subiendo archivos..." : "Subir todo a la Biblioteca"}
          </button>
        </form>
      </div>
    </div>
  );
}
