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
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20">
        <CheckCircle2 className="h-3 w-3" /> Pagado
        {payment.metodo && <span className="text-green-300/70">· {payment.metodo}</span>}
      </span>
    );
  }
  if (isLate) {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-red-500/10 text-red-400 border border-red-500/20">
        <AlertTriangle className="h-3 w-3" /> Vencido
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
      <Clock className="h-3 w-3" /> Pendiente
    </span>
  );
}

/** Tabla de cobros (con filas de carga y estado vacío). */
export default function PaymentsTable({ payments, loading, todayStr, isAdminOrSupervisor, onMarkPaid, onEdit, onDelete }: Props) {
  return (
    <div className="bg-[#19212f] rounded-3xl border border-white/5 shadow-lg overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[800px]">
          <thead>
            <tr className="border-b border-white/5 bg-[#0f1520]">
              <th className="px-6 py-4 text-sm font-medium text-gray-400">Cliente</th>
              <th className="px-6 py-4 text-sm font-medium text-gray-400">Vencimiento</th>
              <th className="px-6 py-4 text-sm font-medium text-gray-400">Monto</th>
              <th className="px-6 py-4 text-sm font-medium text-gray-400">Estado</th>
              <th className="px-6 py-4 text-sm font-medium text-gray-400 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              [1, 2, 3].map(i => (
                <tr key={i} className="animate-pulse border-b border-white/5">
                  <td colSpan={5} className="px-6 py-4"><div className="h-6 bg-white/5 rounded-md"></div></td>
                </tr>
              ))
            ) : payments.length === 0 ? (
              <tr><td colSpan={5} className="text-center py-20 text-gray-500">No hay cobros en esta categoría.</td></tr>
            ) : (
              payments.map(payment => {
                const isLate = payment.estado !== 'Pagado' && payment.vence < todayStr;
                return (
                  <tr key={payment.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group">
                    <td className="px-6 py-4">
                      <p className="text-brand-cream font-medium">{payment.client?.nombre || 'Sin cliente'}</p>
                      <p className="text-xs text-gray-500">{payment.nota || ''}</p>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-300">{formatDateMDY(payment.vence)}</td>
                    <td className="px-6 py-4 text-sm font-semibold text-brand-cream">${payment.monto}</td>
                    <td className="px-6 py-4">
                      <StatusBadge payment={payment} isLate={isLate} />
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                        {payment.estado !== 'Pagado' && isAdminOrSupervisor && (
                          <button onClick={() => onMarkPaid(payment)} className="px-3 py-1.5 bg-green-500/10 text-green-400 hover:bg-green-500/20 rounded-lg text-xs font-medium transition-colors">
                            Marcar Pagado
                          </button>
                        )}
                        <button onClick={() => onEdit(payment)} className="p-2 text-gray-400 hover:text-blue-400 hover:bg-white/5 rounded-lg"><Pencil className="h-4 w-4" /></button>
                        <button onClick={() => onDelete(payment.id)} className="p-2 text-gray-400 hover:text-red-400 hover:bg-white/5 rounded-lg"><Trash2 className="h-4 w-4" /></button>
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
  );
}
