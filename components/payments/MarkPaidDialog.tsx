// components/payments/MarkPaidDialog.tsx
"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { DatePickerMDY } from "@/components/DatePickerMDY";
import { PAYMENT_METHODS, todayISO, type Payment } from "@/utils/payments";
import { usePanelT } from "@/hooks/usePanelT";

type Props = {
  payment: Payment;
  isSaving: boolean;
  onCancel: () => void;
  onConfirm: (metodo: string, fecha: string) => void;
};

/** Modal "Marcar como pagado": pide método y fecha. Se monta al abrirse, así empieza limpio. */
export default function MarkPaidDialog({ payment, isSaving, onCancel, onConfirm }: Props) {
  const [metodo, setMetodo] = useState("");
  const [fecha, setFecha] = useState(todayISO());
  const { t } = usePanelT();
  const P = t.payments;

  return (
    <div className="panel-overlay z-[60]">
      <div className="panel-modal w-full max-w-md p-6 sm:p-7">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-xl font-display font-bold tracking-[-0.01em] text-brand-cream">{P.markPaidTitle}</h3>
          <button onClick={onCancel} aria-label={t.common.close} className="panel-icon-btn"><X className="h-5 w-5" /></button>
        </div>
        <div className="bg-panel-bg/60 rounded-xl p-4 mb-5 ring-1 ring-panel-line flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[12px] text-panel-muted">{P.client}</p>
            <p className="text-brand-cream font-semibold truncate">{payment.client?.nombre}</p>
          </div>
          <div className="text-right">
            <p className="text-[12px] text-panel-muted">{P.amount}</p>
            <p className="font-display text-2xl font-bold text-state-ok tabular-nums">${payment.monto}</p>
          </div>
        </div>
        <div className="space-y-5">
          <div>
            <label className="panel-label">{P.method}</label>
            <select
              value={metodo}
              onChange={e => setMetodo(e.target.value)}
              className="panel-input"
            >
              <option value="">{P.select}</option>
              {PAYMENT_METHODS.map(m => <option key={m} value={m}>{t.paymentMethods[m] ?? m}</option>)}
            </select>
          </div>
          <div>
            <label className="panel-label">{P.payDate}</label>
            <DatePickerMDY value={fecha} onChange={setFecha} />
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onCancel} className="panel-btn-secondary flex-1 py-3">{t.common.cancel}</button>
          <button
            onClick={() => onConfirm(metodo, fecha)}
            disabled={isSaving || !metodo}
            className="panel-btn flex-1 py-3 bg-state-ok text-[#0b2417] hover:brightness-110"
          >
            {isSaving ? t.common.saving : P.confirmPayment}
          </button>
        </div>
      </div>
    </div>
  );
}
