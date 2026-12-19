// components/payments/PaymentSummary.tsx
"use client";

import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";

type Props = { totalPorCobrar: number; totalVencido: number; totalCobradoMes: number };

/** Las tres tarjetas de totales de la página de cobros. */
export default function PaymentSummary({ totalPorCobrar, totalVencido, totalCobradoMes }: Props) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
      <div className="bg-[#19212f] p-6 rounded-3xl border border-white/5 shadow-lg">
        <h3 className="text-gray-400 text-sm mb-1 flex items-center gap-2"><Clock className="h-4 w-4" /> Por cobrar</h3>
        <p className="text-3xl font-bold text-brand-cream">${totalPorCobrar.toLocaleString()}</p>
      </div>
      <div className="bg-[#19212f] p-6 rounded-3xl border border-white/5 shadow-lg">
        <h3 className="text-red-400 text-sm mb-1 flex items-center gap-2"><AlertTriangle className="h-4 w-4" /> Vencido</h3>
        <p className="text-3xl font-bold text-red-400">${totalVencido.toLocaleString()}</p>
      </div>
      <div className="bg-[#19212f] p-6 rounded-3xl border border-white/5 shadow-lg">
        <h3 className="text-green-400 text-sm mb-1 flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /> Cobrado este mes</h3>
        <p className="text-3xl font-bold text-green-400">${totalCobradoMes.toLocaleString()}</p>
      </div>
    </div>
  );
}
