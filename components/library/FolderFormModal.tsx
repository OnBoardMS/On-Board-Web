// components/library/FolderFormModal.tsx
"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { usePanelT } from "@/hooks/usePanelT";

type Props = {
  /** Carpeta donde se creará, o null si es la raíz. */
  parentName: string | null;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (name: string) => void;
};

/** Modal "Nueva Carpeta". Se monta al abrirse, así el nombre empieza vacío cada vez. */
export default function FolderFormModal({ parentName, isSaving, onClose, onSubmit }: Props) {
  const [name, setName] = useState("");
  const { t } = usePanelT();
  const L = t.library;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(name);
  };

  return (
    <div className="panel-overlay z-50">
      <div className="panel-modal w-full max-w-sm p-6 sm:p-7 relative">
        <button onClick={onClose} aria-label={t.common.close} className="panel-icon-btn absolute top-5 right-5"><X className="h-5 w-5" /></button>
        <h2 className="text-xl font-display font-bold tracking-[-0.02em] text-brand-cream mb-6">{L.newFolder}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="panel-label">{L.folderName}</label>
            <input required type="text" value={name} onChange={e => setName(e.target.value)} placeholder={L.folderPlaceholder} className="panel-input" />
            {parentName && <p className="text-xs text-panel-dim mt-2">{L.createdInside(parentName)}</p>}
          </div>
          <button disabled={isSaving} type="submit" className="panel-btn-primary w-full py-3.5">
            {isSaving ? L.creating : L.createFolder}
          </button>
        </form>
      </div>
    </div>
  );
}
