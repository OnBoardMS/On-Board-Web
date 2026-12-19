// components/ConfirmDialog.tsx
"use client";

import { AlertTriangle } from "lucide-react";
import { usePanelT } from "@/hooks/usePanelT";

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
  title, message, confirmLabel, busyLabel,
  isProcessing = false, error, onCancel, onConfirm,
}: Props) {
  const { t } = usePanelT();
  return (
    <div className="panel-overlay z-[110]">
      <div className="panel-modal w-full max-w-sm p-7 text-center">
        <div className="w-14 h-14 bg-state-danger/[0.12] rounded-2xl ring-1 ring-state-danger/25 flex items-center justify-center mx-auto mb-4"><AlertTriangle className="h-6 w-6 text-state-danger" /></div>
        <h3 className="text-xl font-display font-bold tracking-[-0.01em] text-brand-cream mb-2">{title}</h3>
        <p className="text-sm text-panel-muted mb-6 [overflow-wrap:anywhere]">{message}</p>
        {error && <p className="text-sm text-state-danger bg-state-danger/10 rounded-xl px-4 py-2.5 mb-4 -mt-2">{error}</p>}
        <div className="flex gap-3">
          <button onClick={onCancel} disabled={isProcessing} className="panel-btn-secondary flex-1 py-3">{t.common.cancel}</button>
          <button onClick={onConfirm} disabled={isProcessing} className="panel-btn-danger flex-1 py-3">{isProcessing ? (busyLabel ?? t.common.deleting) : (confirmLabel ?? t.common.yesDelete)}</button>
        </div>
      </div>
    </div>
  );
}
