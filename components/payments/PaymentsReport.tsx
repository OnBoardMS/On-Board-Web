// components/payments/PaymentsReport.tsx
// Estado de cuenta imprimible (o para guardar como PDF desde el diálogo de impresión del navegador).
// Se monta directo en <body> y solo se ve al imprimir (ver @media print en globals.css).
"use client";

import { createPortal } from "react-dom";
import { formatDateMDY, formatDateTimeMDY } from "@/utils/formatDate";
import type { Payment } from "@/utils/payments";
import { usePanelT } from "@/hooks/usePanelT";

export type ReportFilter = "pendiente" | "pagados" | "todos";

export const REPORT_ELEMENT_ID = "payments-report";

const money = (n: number) =>
  n.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 });

type Props = {
  payments: Payment[];
  filter: ReportFilter;
  todayStr: string;
  /** Momento en que se generó (se muestra en el encabezado). */
  generatedAt: Date;
};

export default function PaymentsReport({ payments, filter, todayStr, generatedAt }: Props) {
  const { t } = usePanelT();
  const P = t.payments;
  // Solo se monta tras pulsar "Imprimir" (en el navegador). Se dibuja en el mismo paso,
  // sin esperar otro render, para que ya esté en la página cuando se abre el diálogo.
  if (typeof document === "undefined") return null;

  const rows = payments
    .filter(p => (filter === "pendiente" ? p.estado !== "Pagado" : filter === "pagados" ? p.estado === "Pagado" : true))
    .sort((a, b) => a.vence.localeCompare(b.vence) || (a.client?.nombre ?? "").localeCompare(b.client?.nombre ?? ""));

  const sum = (list: Payment[]) => list.reduce((acc, p) => acc + p.monto, 0);
  const pendientes = rows.filter(p => p.estado !== "Pagado");
  const vencidos = pendientes.filter(p => p.vence < todayStr);
  const pagados = rows.filter(p => p.estado === "Pagado");

  const totals: { label: string; value: number; tone: string }[] = [];
  if (filter !== "pagados") {
    totals.push({ label: P.outstanding, value: sum(pendientes), tone: "text-[#111827]" });
    totals.push({ label: P.overdue, value: sum(vencidos), tone: "text-[#b42318]" });
  }
  if (filter !== "pendiente") totals.push({ label: P.collected, value: sum(pagados), tone: "text-[#067647]" });

  const statusOf = (p: Payment) =>
    p.estado === "Pagado"
      ? { text: t.paymentStatus.Pagado, tone: "text-[#067647]" }
      : p.vence < todayStr
        ? { text: P.overdue, tone: "text-[#b42318]" }
        : { text: t.paymentStatus.Pendiente, tone: "text-[#b54708]" };

  return createPortal(
    <div id={REPORT_ELEMENT_ID} className="bg-white text-[#111827] font-sans text-[12px] leading-snug">
      {/* Encabezado */}
      <div className="flex items-start justify-between gap-6 border-b-2 border-[#111827] pb-4">
        {/* El logo es crema; en papel se imprime en oscuro */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/img/logo-principal.svg" alt="On Board Marketing Solutions" className="h-12 w-auto [filter:brightness(0)]" />
        <div className="text-right">
          <p className="font-display text-[22px] font-bold tracking-[-0.02em]">{P.statement}</p>
          <p className="mt-0.5 text-[13px] font-semibold text-[#346595]">{P.reportLabels[filter]}</p>
          <p className="mt-1 text-[11px] text-[#4b5563] tabular-nums">{P.generatedOn} {formatDateTimeMDY(generatedAt)}</p>
        </div>
      </div>

      {/* Totales */}
      <div className="mt-5 flex gap-3">
        {totals.map(t => (
          <div key={t.label} className="flex-1 rounded-lg border border-[#d1d5db] px-4 py-3">
            <p className="text-[11px] font-medium text-[#4b5563]">{t.label}</p>
            <p className={`mt-1 font-display text-[18px] font-bold tabular-nums ${t.tone}`}>{money(t.value)}</p>
          </div>
        ))}
        <div className="flex-1 rounded-lg border border-[#d1d5db] px-4 py-3">
          <p className="text-[11px] font-medium text-[#4b5563]">{P.charges}</p>
          <p className="mt-1 font-display text-[18px] font-bold tabular-nums">{rows.length}</p>
        </div>
      </div>

      {/* Detalle */}
      {rows.length === 0 ? (
        <p className="mt-8 text-center text-[#4b5563]">{P.empty}</p>
      ) : (
        <table className="mt-6 w-full border-collapse">
          <thead>
            <tr className="border-b border-[#111827] text-left text-[11px] font-semibold text-[#374151]">
              <th className="py-2 pr-3">{P.client}</th>
              <th className="py-2 pr-3">{P.note2}</th>
              <th className="py-2 pr-3">{P.dueDate}</th>
              <th className="py-2 pr-3">{P.status}</th>
              <th className="py-2 pr-3">{P.paidOn}</th>
              <th className="py-2 text-right">{P.amount}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(p => {
              const st = statusOf(p);
              return (
                <tr key={p.id} className="border-b border-[#e5e7eb] align-top [break-inside:avoid]">
                  <td className="py-2 pr-3 font-semibold">{p.client?.nombre || t.common.noClient}</td>
                  <td className="py-2 pr-3 text-[#4b5563]">{p.nota || "—"}</td>
                  <td className="py-2 pr-3 tabular-nums">{formatDateMDY(p.vence)}</td>
                  <td className={`py-2 pr-3 font-semibold ${st.tone}`}>{st.text}</td>
                  <td className="py-2 pr-3 tabular-nums text-[#4b5563]">
                    {p.fecha_pago ? `${formatDateMDY(p.fecha_pago)}${p.metodo ? ` · ${t.paymentMethods[p.metodo] ?? p.metodo}` : ""}` : "—"}
                  </td>
                  <td className="py-2 text-right font-semibold tabular-nums">{money(p.monto)}</td>
                </tr>
              );
            })}
          </tbody>
          <tfoot>
            <tr className="border-t-2 border-[#111827]">
              <td colSpan={5} className="py-2 pr-3 text-right font-semibold">{P.total}</td>
              <td className="py-2 text-right font-display text-[14px] font-bold tabular-nums">{money(sum(rows))}</td>
            </tr>
          </tfoot>
        </table>
      )}

      <p className="mt-8 text-center text-[10px] text-[#6b7280]">On Board Marketing Solutions</p>
    </div>,
    document.body
  );
}
