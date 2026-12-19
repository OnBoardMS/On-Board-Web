// components/payments/MarkPaidDialog.tsx
"use client";

import { useState } from "react";
import { X } from "lucide-react";
import { DatePickerMDY } from "@/components/DatePickerMDY";
import { PAYMENT_METHODS, todayISO, type Payment } from "@/utils/payments";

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

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#19212f] w-full max-w-md rounded-3xl border border-white/10 shadow-2xl p-8 animate-in zoom-in-95">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-bold text-brand-cream">Marcar como pagado</h3>
          <button onClick={onCancel} className="text-gray-400 hover:text-white"><X className="h-5 w-5" /></button>
        </div>
        <div className="bg-[#070a12] rounded-xl p-4 mb-4 border border-white/5">
          <p className="text-sm text-gray-400 mb-1">Cliente</p>
          <p className="text-brand-cream font-medium mb-3">{payment.client?.nombre}</p>
          <p className="text-sm text-gray-400 mb-1">Monto</p>
          <p className="text-2xl font-bold text-green-400">${payment.monto}</p>
        </div>
        <div className="space-y-4">
          <div>
            <label className="block text-sm text-gray-400 mb-1">Método de pago *</label>
            <select
              value={metodo}
              onChange={e => setMetodo(e.target.value)}
              className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500"
            >
              <option value="">Seleccionar...</option>
              {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-1">Fecha de pago</label>
            <DatePickerMDY value={fecha} onChange={setFecha} />
          </div>
        </div>
        <div className="flex gap-3 mt-6">
          <button onClick={onCancel} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-brand-cream text-sm font-medium rounded-xl transition-colors">Cancelar</button>
          <button
            onClick={() => onConfirm(metodo, fecha)}
            disabled={isSaving || !metodo}
            className="flex-1 py-3 bg-green-600 hover:bg-green-500 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50"
          >
            {isSaving ? 'Guardando...' : 'Confirmar pago'}
          </button>
        </div>
      </div>
    </div>
  );
}
