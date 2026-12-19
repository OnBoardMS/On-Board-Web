// components/library/FolderFormModal.tsx
"use client";

import { useState } from "react";
import { X } from "lucide-react";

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit(name);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#19212f] w-full max-w-sm rounded-3xl border border-white/10 shadow-2xl p-8 relative">
        <button onClick={onClose} className="absolute top-6 right-6 text-gray-400 hover:text-white"><X className="h-5 w-5" /></button>
        <h2 className="text-2xl font-display font-semibold text-brand-cream mb-6">Nueva Carpeta</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Nombre de la carpeta</label>
            <input required type="text" value={name} onChange={e => setName(e.target.value)} placeholder="Ej: Manuales de Marca" className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
            {parentName && <p className="text-xs text-gray-500 mt-1">Se creará dentro de &quot;{parentName}&quot;</p>}
          </div>
          <button disabled={isSaving} type="submit" className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-4 rounded-xl transition-colors disabled:opacity-50">
            {isSaving ? "Creando..." : "Crear Carpeta"}
          </button>
        </form>
      </div>
    </div>
  );
}
