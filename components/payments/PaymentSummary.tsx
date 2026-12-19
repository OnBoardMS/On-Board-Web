// components/payments/PaymentSummary.tsx
"use client";

import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import { usePanelT } from "@/hooks/usePanelT";

type Props = { totalPorCobrar: number; totalVencido: number; totalCobradoMes: number };

/** Las tres tarjetas de totales de la página de cobros. */
export default function PaymentSummary({ totalPorCobrar, totalVencido, totalCobradoMes }: Props) {
  const { t } = usePanelT();
  const P = t.payments;
  return (
    <div className="grid grid-cols-3 gap-3 md:gap-4 mb-6 md:mb-8">
      <div className="bg-panel-surface p-3.5 sm:p-6 rounded-2xl shadow-card">
        <h3 className="text-panel-muted text-[12px] sm:text-[13px] font-medium flex items-center gap-2"><Clock className="h-4 w-4 hidden sm:block" /> {P.outstanding}</h3>
        <p className="mt-2 sm:mt-3 font-display text-[20px] sm:text-[30px] leading-none font-bold tracking-[-0.03em] text-brand-cream tabular-nums">${totalPorCobrar.toLocaleString()}</p>
      </div>
      <div className="bg-panel-surface p-3.5 sm:p-6 rounded-2xl shadow-card">
        <h3 className="text-panel-muted text-[12px] sm:text-[13px] font-medium flex items-center gap-2"><AlertTriangle className="h-4 w-4 text-state-danger hidden sm:block" /> {P.overdue}</h3>
        <p className={`mt-2 sm:mt-3 font-display text-[20px] sm:text-[30px] leading-none font-bold tracking-[-0.03em] tabular-nums ${totalVencido ? 'text-state-danger' : 'text-brand-cream'}`}>${totalVencido.toLocaleString()}</p>
      </div>
      <div className="bg-panel-surface p-3.5 sm:p-6 rounded-2xl shadow-card">
        <h3 className="text-panel-muted text-[12px] sm:text-[13px] font-medium flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-state-ok hidden sm:block" /> {P.collectedThisMonth}</h3>
        <p className="mt-2 sm:mt-3 font-display text-[20px] sm:text-[30px] leading-none font-bold tracking-[-0.03em] text-state-ok tabular-nums">${totalCobradoMes.toLocaleString()}</p>
      </div>
    </div>
  );
}
