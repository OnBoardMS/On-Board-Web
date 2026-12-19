// components/clients/DeleteClientDialog.tsx
"use client";

import { AlertTriangle, PauseCircle } from "lucide-react";

type Props = {
  clientName: string;
  /** 'delete': confirmar borrado. 'pause': tiene pagos, se ofrece cambiarlo a Pausado. */
  mode: 'delete' | 'pause';
  /** Número de pagos del cliente (modo 'pause'); null si no se conoce. */
  paymentsCount: number | null;
  isProcessing: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

/** Confirmación de borrar un cliente, o aviso de que tiene pagos con la opción de pausarlo. */
export default function DeleteClientDialog({ clientName, mode, paymentsCount, isProcessing, onCancel, onConfirm }: Props) {
  const isPause = mode === 'pause';
  const pagos = paymentsCount
    ? `${paymentsCount} ${paymentsCount === 1 ? 'pago registrado' : 'pagos registrados'}`
    : 'pagos registrados';

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#19212f] w-full max-w-sm rounded-3xl border border-white/10 shadow-2xl p-8 text-center animate-in zoom-in-95">
        {isPause ? (
          <>
            <div className="w-16 h-16 bg-amber-500/10 rounded-full flex items-center justify-center mx-auto mb-4"><PauseCircle className="h-8 w-8 text-amber-400" /></div>
            <h3 className="text-xl font-bold text-brand-cream mb-2">No se puede eliminar</h3>
            <p className="text-sm text-gray-400 mb-6">
              <span className="text-brand-cream">{clientName}</span> tiene {pagos}. Cámbialo a Pausado para conservar su historial; ya no se le generarán cuotas mensuales.
            </p>
          </>
        ) : (
          <>
            <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4"><AlertTriangle className="h-8 w-8 text-red-500" /></div>
            <h3 className="text-xl font-bold text-brand-cream mb-2">¿Eliminar cliente?</h3>
            <p className="text-sm text-gray-400 mb-6">
              Se borrará <span className="text-brand-cream">{clientName}</span> junto con sus trabajos y visitas. Esta acción no se puede deshacer.
            </p>
          </>
        )}
        <div className="flex gap-3">
          <button onClick={onCancel} disabled={isProcessing} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-brand-cream text-sm font-medium rounded-xl transition-colors disabled:opacity-50">Cancelar</button>
          {isPause ? (
            <button onClick={onConfirm} disabled={isProcessing} className="flex-1 py-3 bg-amber-500 hover:bg-amber-400 text-[#070a12] text-sm font-semibold rounded-xl transition-colors disabled:opacity-50">{isProcessing ? "Guardando..." : "Cambiar a Pausado"}</button>
          ) : (
            <button onClick={onConfirm} disabled={isProcessing} className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50">{isProcessing ? "Eliminando..." : "Sí, eliminar"}</button>
          )}
        </div>
      </div>
    </div>
  );
}
