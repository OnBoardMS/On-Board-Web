// components/clients/DeleteClientDialog.tsx
"use client";

import { AlertTriangle, PauseCircle } from "lucide-react";
import { usePanelT } from "@/hooks/usePanelT";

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
  const { t } = usePanelT();
  const C = t.clients;
  const pagos = C.paymentsCount(paymentsCount);

  return (
    <div className="panel-overlay z-[60]">
      <div className="panel-modal w-full max-w-sm p-7 text-center">
        {isPause ? (
          <>
            <div className="w-14 h-14 bg-state-warn/[0.12] rounded-2xl ring-1 ring-state-warn/25 flex items-center justify-center mx-auto mb-4"><PauseCircle className="h-6 w-6 text-state-warn" /></div>
            <h3 className="text-xl font-display font-bold tracking-[-0.01em] text-brand-cream mb-2">{C.cannotDelete}</h3>
            <p className="text-sm text-panel-muted mb-6">
              <span className="text-brand-cream">{clientName}</span> {C.pauseMsgHas} {pagos}{C.pauseMsgRest}
            </p>
          </>
        ) : (
          <>
            <div className="w-14 h-14 bg-state-danger/[0.12] rounded-2xl ring-1 ring-state-danger/25 flex items-center justify-center mx-auto mb-4"><AlertTriangle className="h-6 w-6 text-state-danger" /></div>
            <h3 className="text-xl font-display font-bold tracking-[-0.01em] text-brand-cream mb-2">{C.deleteTitle}</h3>
            <p className="text-sm text-panel-muted mb-6">
              {C.deleteMsgBefore} <span className="text-brand-cream">{clientName}</span> {C.deleteMsgAfter}
            </p>
          </>
        )}
        <div className="flex gap-3">
          <button onClick={onCancel} disabled={isProcessing} className="panel-btn-secondary flex-1 py-3">{t.common.cancel}</button>
          {isPause ? (
            <button onClick={onConfirm} disabled={isProcessing} className="panel-btn flex-1 py-3 bg-state-warn text-[#241a05] hover:bg-[#efc773]">{isProcessing ? t.common.saving : C.changeToPaused}</button>
          ) : (
            <button onClick={onConfirm} disabled={isProcessing} className="panel-btn-danger flex-1 py-3">{isProcessing ? t.common.deleting : t.common.yesDelete}</button>
          )}
        </div>
      </div>
    </div>
  );
}
