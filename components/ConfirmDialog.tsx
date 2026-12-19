// components/ConfirmDialog.tsx
"use client";

import { AlertTriangle } from "lucide-react";

type Props = {
  title: string;
  message: React.ReactNode;
  confirmLabel?: string;
  /** Texto del botón mientras se procesa. */
  busyLabel?: string;
  isProcessing?: boolean;
  /** Error a mostrar dentro del modal (p. ej. si el borrado falló). */
  error?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
};

/** Confirmación de una acción destructiva, con el estilo de los modales del panel (en lugar de confirm()). */
export default function ConfirmDialog({
  title, message, confirmLabel = "Sí, eliminar", busyLabel = "Eliminando...",
  isProcessing = false, error, onCancel, onConfirm,
}: Props) {
  return (
    <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#19212f] w-full max-w-sm rounded-3xl border border-white/10 shadow-2xl p-8 text-center animate-in zoom-in-95">
        <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4"><AlertTriangle className="h-8 w-8 text-red-500" /></div>
        <h3 className="text-xl font-bold text-brand-cream mb-2">{title}</h3>
        <p className="text-sm text-gray-400 mb-6 [overflow-wrap:anywhere]">{message}</p>
        {error && <p className="text-sm text-red-400 bg-red-500/10 rounded-xl px-4 py-2 mb-4 -mt-2">{error}</p>}
        <div className="flex gap-3">
          <button onClick={onCancel} disabled={isProcessing} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-brand-cream text-sm font-medium rounded-xl transition-colors disabled:opacity-50">Cancelar</button>
          <button onClick={onConfirm} disabled={isProcessing} className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50">{isProcessing ? busyLabel : confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
