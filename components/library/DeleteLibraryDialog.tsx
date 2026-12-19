// components/library/DeleteLibraryDialog.tsx
"use client";

import { Trash2 } from "lucide-react";
import type { LibraryTarget } from "@/utils/library";

type Props = {
  target: LibraryTarget;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

/** Confirmación para borrar un archivo o una carpeta (con todo su contenido). */
export default function DeleteLibraryDialog({ target, isDeleting, onCancel, onConfirm }: Props) {
  const isFolder = target.type === 'folder';
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#19212f] w-full max-w-sm rounded-3xl border border-white/10 shadow-2xl p-8 text-center">
        <Trash2 className="h-12 w-12 text-red-500 mx-auto mb-4" />
        <h3 className="text-xl font-bold text-brand-cream mb-2">¿Eliminar {isFolder ? 'carpeta' : 'archivo'}?</h3>
        <p className="text-sm text-gray-400 mb-6">
          {isFolder ? `Se borrará "${target.name}" y todo su contenido.` : `Se borrará "${target.name}".`}
        </p>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-brand-cream font-medium rounded-xl">Cancelar</button>
          <button onClick={onConfirm} disabled={isDeleting} className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white font-medium rounded-xl disabled:opacity-50">{isDeleting ? "Eliminando..." : "Sí, eliminar"}</button>
        </div>
      </div>
    </div>
  );
}
