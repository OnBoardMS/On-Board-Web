// components/projects/DeleteJobDialog.tsx
"use client";

import { AlertTriangle } from "lucide-react";

type Props = { isDeleting: boolean; onCancel: () => void; onConfirm: () => void };

export default function DeleteJobDialog({ isDeleting, onCancel, onConfirm }: Props) {
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#19212f] w-full max-w-sm rounded-3xl border border-white/10 shadow-2xl p-8 text-center animate-in zoom-in-95">
        <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4"><AlertTriangle className="h-8 w-8 text-red-500" /></div>
        <h3 className="text-xl font-bold text-brand-cream mb-2">¿Eliminar proyecto?</h3>
        <p className="text-sm text-gray-400 mb-6">Esta acción no se puede deshacer. También se borrarán los recursos y el chat del proyecto.</p>
        <div className="flex gap-3">
          <button onClick={onCancel} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-brand-cream text-sm font-medium rounded-xl transition-colors">Cancelar</button>
          <button onClick={onConfirm} disabled={isDeleting} className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50">{isDeleting ? "Eliminando..." : "Sí, eliminar"}</button>
        </div>
      </div>
    </div>
  );
}
