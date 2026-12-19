// components/payments/PaymentsTable.tsx
"use client";

import { AlertTriangle, CheckCircle2, Clock, Pencil, Trash2 } from "lucide-react";
import { formatDateMDY } from "@/utils/formatDate";
import type { Payment } from "@/utils/payments";

type Props = {
  payments: Payment[];
  loading: boolean;
  todayStr: string;
  isAdminOrSupervisor: boolean;
  onMarkPaid: (payment: Payment) => void;
  onEdit: (payment: Payment) => void;
  onDelete: (id: string) => void;
};

function StatusBadge({ payment, isLate }: { payment: Payment; isLate: boolean }) {
  if (payment.estado === 'Pagado') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-state-ok/[0.12] text-state-ok">
        <CheckCircle2 className="h-3 w-3" /> Pagado
        {payment.metodo && <span className="font-medium text-state-ok/75">· {payment.metodo}</span>}
      </span>
    );
  }
  if (isLate) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-state-danger/[0.12] text-state-danger">
        <AlertTriangle className="h-3 w-3" /> Vencido
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-state-warn/[0.12] text-state-warn">
      <Clock className="h-3 w-3" /> Pendiente
    </span>
  );
}

/** Tabla de cobros (con filas de carga y estado vacío). */
export default function PaymentsTable({ payments, loading, todayStr, isAdminOrSupervisor, onMarkPaid, onEdit, onDelete }: Props) {
  return (
    <>
    {/* Celular: tarjetas */}
    <div className="md:hidden space-y-3">
      {loading ? (
        [1, 2, 3].map(i => <div key={i} className="h-24 rounded-2xl bg-panel-surface shadow-card animate-pulse" />)
      ) : payments.length === 0 ? (
        <div className="panel-card py-14 text-center text-sm text-panel-dim">No hay cobros en esta categoría.</div>
      ) : (
        payments.map(payment => {
          const isLate = payment.estado !== 'Pagado' && payment.vence < todayStr;
          return (
            <div key={payment.id} className="panel-card p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-[16px] font-bold text-brand-cream truncate">{payment.client?.nombre || 'Sin cliente'}</p>
                  {payment.nota && <p className="text-[12.5px] text-panel-dim truncate">{payment.nota}</p>}
                </div>
                <p className="shrink-0 font-display text-[18px] font-bold text-brand-cream tabular-nums">${payment.monto}</p>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <StatusBadge payment={payment} isLate={isLate} />
                <span className={`text-[12.5px] tabular-nums ${isLate ? 'text-state-danger' : 'text-panel-muted'}`}>Vence {formatDateMDY(payment.vence)}</span>
              </div>
              <div className="mt-3 pt-3 border-t border-panel-line flex items-center justify-end gap-2">
                {payment.estado !== 'Pagado' && isAdminOrSupervisor && (
                  <button onClick={() => onMarkPaid(payment)} className="panel-btn mr-auto py-2 px-3 text-[13px] bg-state-ok/[0.12] text-state-ok hover:bg-state-ok/20">
                    <CheckCircle2 className="h-3.5 w-3.5" /> Marcar Pagado
                  </button>
                )}
                <button onClick={() => onEdit(payment)} aria-label="Editar cobro" className="panel-icon-btn h-9 w-9 hover:text-blue-400"><Pencil className="h-4 w-4" /></button>
                <button onClick={() => onDelete(payment.id)} aria-label="Eliminar cobro" className="panel-icon-btn h-9 w-9 hover:text-state-danger"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
          );
        })
      )}
    </div>

    {/* Computadora: tabla */}
    <div className="hidden md:block bg-panel-surface rounded-2xl shadow-card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[800px]">
          <thead>
            <tr className="border-b border-panel-line2">
              <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted">Cliente</th>
              <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted">Vencimiento</th>
              <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted">Monto</th>
              <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted">Estado</th>
              <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [1, 2, 3].map(i => (
                <tr key={i} className="animate-pulse border-b border-panel-line">
                  <td colSpan={5} className="px-6 py-4"><div className="h-6 bg-white/[0.04] rounded-md"></div></td>
                </tr>
              ))
            ) : payments.length === 0 ? (
              <tr><td colSpan={5} className="text-center py-20 text-sm text-panel-dim">No hay cobros en esta categoría.</td></tr>
            ) : (
              payments.map(payment => {
                const isLate = payment.estado !== 'Pagado' && payment.vence < todayStr;
                return (
                  <tr key={payment.id} className="border-b border-panel-line last:border-0 hover:bg-white/[0.025] transition-colors group">
                    <td className="px-6 py-4">
                      <p className="text-brand-cream font-semibold">{payment.client?.nombre || 'Sin cliente'}</p>
                      <p className="text-xs text-panel-dim">{payment.nota || ''}</p>
                    </td>
                    <td className={`px-6 py-4 text-sm tabular-nums ${isLate ? 'text-state-danger' : 'text-brand-cream/85'}`}>{formatDateMDY(payment.vence)}</td>
                    <td className="px-6 py-4 text-sm font-semibold text-brand-cream tabular-nums">${payment.monto}</td>
                    <td className="px-6 py-4">
                      <StatusBadge payment={payment} isLate={isLate} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                        {payment.estado !== 'Pagado' && isAdminOrSupervisor && (
                          <button onClick={() => onMarkPaid(payment)} className="mr-1 px-3 py-1.5 bg-state-ok/[0.12] text-state-ok hover:bg-state-ok/20 rounded-lg text-xs font-semibold transition-colors">
                            Marcar Pagado
                          </button>
                        )}
                        <button onClick={() => onEdit(payment)} aria-label="Editar cobro" className="panel-icon-btn hover:text-blue-400"><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => onDelete(payment.id)} aria-label="Eliminar cobro" className="panel-icon-btn hover:text-state-danger"><Trash2 className="h-4 w-4" /></button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
    </>
  );
}
