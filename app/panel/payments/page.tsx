// app/panel/payments/page.tsx
"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { useRealtimeRefetch } from "@/hooks/useRealtimeRefetch";
import {
  todayISO, computePaymentTotals, missingMonthlyCharges, DUPLICATE_MONTHLY_CODE,
  listPayments, listBillingClients, createPayment, updatePayment, deletePayment,
  type Payment, type PaymentPayload, type BillingClient,
} from "@/utils/payments";
import PaymentSummary from "@/components/payments/PaymentSummary";
import PaymentsTable from "@/components/payments/PaymentsTable";
import PaymentFormModal from "@/components/payments/PaymentFormModal";
import MarkPaidDialog from "@/components/payments/MarkPaidDialog";
import DeletePaymentDialog from "@/components/payments/DeletePaymentDialog";
import { Plus, Loader2, RefreshCw } from "lucide-react";

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [clients, setClients] = useState<BillingClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingForm, setLoadingForm] = useState(true);

  const supabase = useMemo(() => createClient(), []);
  const { user, profile, loading: sessionLoading } = useSession();
  const isAdminOrSupervisor = profile?.role === 'admin' || profile?.role === 'supervisor' || profile?.role === 'developer';

  const [filter, setFilter] = useState<'pendiente' | 'pagados' | 'todos'>('pendiente');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Modal de "Marcar como pagado"
  const [markPaidTarget, setMarkPaidTarget] = useState<Payment | null>(null);
  const [isMarkingPaid, setIsMarkingPaid] = useState(false);

  const fetchPayments = useCallback(async (showLoading = true) => {
    if (!user) return;
    if (showLoading) setLoading(true);
    const data = await listPayments(supabase);
    if (data) setPayments(data);
    setLoading(false);
  }, [supabase, user]);

  useEffect(() => {
    if (sessionLoading) return;
    const fetchFormData = async () => {
      if (!user) { setLoadingForm(false); return; }
      setLoadingForm(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setLoadingForm(false); return; }
      if (isAdminOrSupervisor) {
        const clientsData = await listBillingClients(supabase);
        if (clientsData) setClients(clientsData);
      }
      setLoadingForm(false);
    };
    fetchFormData();
  }, [supabase, user, isAdminOrSupervisor, sessionLoading]);

  useEffect(() => { fetchPayments(); }, [fetchPayments]);

  // Tiempo real: si otro usuario crea, edita, paga o borra un cobro, la lista se actualiza.
  useRealtimeRefetch("payments", [{ table: "payments" }], () => fetchPayments(false));

  const generateMonthlyPayments = async () => {
    if (!isAdminOrSupervisor) return;
    setIsGenerating(true);
    const currentMonthStr = todayISO().slice(0, 7);
    let createdCount = 0;
    const failed: string[] = [];
    for (const charge of missingMonthlyCharges(clients, payments, currentMonthStr)) {
      const { error } = await createPayment(supabase, charge);
      if (!error) createdCount++;
      // 23505: otra persona ya generó esa cuota a la vez (índice único en la BD); no es un fallo
      else if (error.code !== DUPLICATE_MONTHLY_CODE) failed.push(clients.find(c => c.id === charge.client_id)?.nombre ?? charge.client_id);
    }
    setIsGenerating(false);
    if (failed.length > 0) setToast({ message: `No se pudo generar el cobro de: ${failed.join(', ')}`, type: "error" });
    else if (createdCount > 0) setToast({ message: `Se generaron ${createdCount} cobros automáticos`, type: "success" });
    else setToast({ message: "Todos los clientes activos ya tienen su cobro este mes", type: "error" });
  };

  const openCreateModal = () => {
    setEditingPayment(null);
    setIsModalOpen(true);
  };

  const openEditModal = (payment: Payment) => {
    setEditingPayment(payment);
    setIsModalOpen(true);
  };

  const handleSave = async (payload: PaymentPayload) => {
    setIsSaving(true);
    if (editingPayment) {
      const { error } = await updatePayment(supabase, editingPayment.id, payload);
      if (error?.code === DUPLICATE_MONTHLY_CODE) setToast({ message: "Ese cliente ya tiene su cuota mensual en ese mes", type: "error" });
      else if (error) setToast({ message: "Error al actualizar: " + error.message, type: "error" });
      else { setToast({ message: "Cobro actualizado", type: "success" }); setIsModalOpen(false); }
    } else {
      const { error } = await createPayment(supabase, payload);
      if (error) setToast({ message: "Error al crear: " + error.message, type: "error" });
      else { setToast({ message: "Cobro registrado", type: "success" }); setIsModalOpen(false); }
    }
    setIsSaving(false);
  };

  // Confirmar "Marcar como pagado" con método
  const confirmMarkPaid = async (metodo: string, fecha: string) => {
    if (!markPaidTarget) return;
    if (!metodo) {
      setToast({ message: "Selecciona el método de pago", type: 'error' });
      return;
    }
    setIsMarkingPaid(true);
    const { error } = await updatePayment(supabase, markPaidTarget.id, {
      estado: 'Pagado',
      fecha_pago: fecha || todayISO(),
      metodo,
    });
    if (error) setToast({ message: "Error: " + error.message, type: 'error' });
    else {
      setToast({ message: "Cobro marcado como pagado", type: 'success' });
      setMarkPaidTarget(null);
      fetchPayments(false);
    }
    setIsMarkingPaid(false);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const { error } = await deletePayment(supabase, deleteTarget);
    if (error) setToast({ message: "Error al eliminar", type: "error" });
    else setToast({ message: "Cobro eliminado", type: "success" });
    setIsDeleting(false);
    setDeleteTarget(null);
  };

  const todayStr = todayISO();
  const totals = computePaymentTotals(payments, todayStr);

  const filteredPayments = payments.filter(p => {
    if (filter === 'pendiente') return p.estado !== 'Pagado';
    if (filter === 'pagados') return p.estado === 'Pagado';
    return true;
  });

  return (
    <>
      <PanelNavbar title="Pagos y Cobros" />

      <div className="p-8 max-w-[1400px] mx-auto w-full overflow-x-hidden">
        <PaymentSummary {...totals} />

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div className="flex bg-[#19212f] p-1.5 rounded-xl border border-white/5">
            <button onClick={() => setFilter('pendiente')} className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${filter === 'pendiente' ? 'bg-white/10 text-brand-cream' : 'text-gray-400 hover:text-white'}`}>Pendientes</button>
            <button onClick={() => setFilter('pagados')} className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${filter === 'pagados' ? 'bg-white/10 text-brand-cream' : 'text-gray-400 hover:text-white'}`}>Pagados</button>
            <button onClick={() => setFilter('todos')} className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${filter === 'todos' ? 'bg-white/10 text-brand-cream' : 'text-gray-400 hover:text-white'}`}>Todos</button>
          </div>
          {isAdminOrSupervisor && (
            <div className="flex gap-3 w-full md:w-auto">
              <button onClick={generateMonthlyPayments} disabled={isGenerating} className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 text-brand-cream px-4 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50">
                {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                Generar Cobros del Mes
              </button>
              <button onClick={openCreateModal} className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors shadow-lg shadow-blue-600/20">
                <Plus className="h-4 w-4" /> Registrar Cobro
              </button>
            </div>
          )}
        </div>

        <PaymentsTable
          payments={filteredPayments}
          loading={loading}
          todayStr={todayStr}
          isAdminOrSupervisor={isAdminOrSupervisor}
          onMarkPaid={setMarkPaidTarget}
          onEdit={openEditModal}
          onDelete={setDeleteTarget}
        />
      </div>

      {markPaidTarget && (
        <MarkPaidDialog
          payment={markPaidTarget}
          isSaving={isMarkingPaid}
          onCancel={() => setMarkPaidTarget(null)}
          onConfirm={confirmMarkPaid}
        />
      )}

      {deleteTarget && (
        <DeletePaymentDialog
          isDeleting={isDeleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
        />
      )}

      {isModalOpen && (
        <PaymentFormModal
          editingPayment={editingPayment}
          clients={clients}
          isSaving={isSaving}
          onClose={() => setIsModalOpen(false)}
          onSubmit={handleSave}
          onError={(message) => setToast({ message, type: 'error' })}
        />
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
