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
import PaymentsReport, { REPORT_ELEMENT_ID, type ReportFilter } from "@/components/payments/PaymentsReport";
import { usePanelT } from "@/hooks/usePanelT";
import { formatDateMDY } from "@/utils/formatDate";
import { Plus, Loader2, RefreshCw, Printer } from "lucide-react";

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [clients, setClients] = useState<BillingClient[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingForm, setLoadingForm] = useState(true);

  const supabase = useMemo(() => createClient(), []);
  const { user, profile, loading: sessionLoading } = useSession();
  const { t } = usePanelT();
  const P = t.payments;
  const isAdminOrSupervisor = profile?.role === 'admin' || profile?.role === 'supervisor' || profile?.role === 'developer';

  const [filter, setFilter] = useState<'pendiente' | 'pagados' | 'todos'>('pendiente');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Estado de cuenta para imprimir o guardar como PDF
  const [isPrintMenuOpen, setIsPrintMenuOpen] = useState(false);
  const [report, setReport] = useState<{ filter: ReportFilter; at: Date; request: number } | null>(null);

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
    if (failed.length > 0) setToast({ message: P.generateFailed(failed.join(', ')), type: "error" });
    else if (createdCount > 0) setToast({ message: P.generated(createdCount), type: "success" });
    else setToast({ message: P.allHaveCharge, type: "error" });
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
      if (error?.code === DUPLICATE_MONTHLY_CODE) setToast({ message: P.duplicateMonthly, type: "error" });
      else if (error) setToast({ message: P.updateError + error.message, type: "error" });
      else { setToast({ message: P.updated, type: "success" }); setIsModalOpen(false); }
    } else {
      const { error } = await createPayment(supabase, payload);
      if (error) setToast({ message: P.createError + error.message, type: "error" });
      else { setToast({ message: P.created, type: "success" }); setIsModalOpen(false); }
    }
    setIsSaving(false);
  };

  // Confirmar "Marcar como pagado" con método
  const confirmMarkPaid = async (metodo: string, fecha: string) => {
    if (!markPaidTarget) return;
    if (!metodo) {
      setToast({ message: P.pickMethod, type: 'error' });
      return;
    }
    setIsMarkingPaid(true);
    const { error } = await updatePayment(supabase, markPaidTarget.id, {
      estado: 'Pagado',
      fecha_pago: fecha || todayISO(),
      metodo,
    });
    if (error) setToast({ message: t.common.errorPrefix + error.message, type: 'error' });
    else {
      setToast({ message: P.markedPaid, type: 'success' });
      setMarkPaidTarget(null);
      fetchPayments(false);
    }
    setIsMarkingPaid(false);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const { error } = await deletePayment(supabase, deleteTarget);
    if (error) setToast({ message: P.deleteError, type: "error" });
    else setToast({ message: P.deleted, type: "success" });
    setIsDeleting(false);
    setDeleteTarget(null);
  };

  const todayStr = todayISO();
  const totals = computePaymentTotals(payments, todayStr);

  const printReport = (reportFilter: ReportFilter) => {
    setIsPrintMenuOpen(false);
    setReport(r => ({ filter: reportFilter, at: new Date(), request: (r?.request ?? 0) + 1 }));
  };

  // Abre el diálogo de impresión cuando el reporte ya está dibujado.
  // El nombre del documento es el nombre sugerido al guardar como PDF.
  useEffect(() => {
    if (!report) return;
    const previousTitle = document.title;
    document.title = `${P.statement} - ${P.reportLabels[report.filter]} - ${formatDateMDY(todayISO()).replace(/\//g, '-')}`;
    const restore = () => { document.title = previousTitle; };
    window.addEventListener('afterprint', restore, { once: true });
    // Antes de abrir el diálogo se espera a que el reporte esté en la página y a que cargue el logo.
    // La primera vez el diálogo se abría antes y se imprimía el panel en lugar del estado de cuenta.
    let cancelled = false;
    const nextFrame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));
    const waitForReport = async () => {
      const start = performance.now();
      let el = document.getElementById(REPORT_ELEMENT_ID);
      while (!el && performance.now() - start < 3000) { await nextFrame(); el = document.getElementById(REPORT_ELEMENT_ID); }
      const imgs = Array.from(el?.querySelectorAll('img') ?? []);
      const loads = imgs.filter(img => !img.complete).map(img => new Promise<void>(resolve => {
        img.addEventListener('load', () => resolve(), { once: true });
        img.addEventListener('error', () => resolve(), { once: true });
      }));
      // Máximo 4 s esperando el logo para no quedarse colgado
      await Promise.race([Promise.all(loads), new Promise(resolve => setTimeout(resolve, 4000))]);
      await nextFrame(); await nextFrame();
    };
    waitForReport().then(() => { if (!cancelled) window.print(); });
    return () => { cancelled = true; window.removeEventListener('afterprint', restore); };
  }, [report?.request]); // eslint-disable-line react-hooks/exhaustive-deps

  const filteredPayments = payments.filter(p => {
    if (filter === 'pendiente') return p.estado !== 'Pagado';
    if (filter === 'pagados') return p.estado === 'Pagado';
    return true;
  });

  return (
    <>
      <PanelNavbar title="Pagos y Cobros" />

      <div className="px-4 pt-8 pb-24 md:px-10 md:py-10 max-w-[1280px] mx-auto w-full overflow-x-hidden">
        <PaymentSummary {...totals} />

        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 md:gap-4 mb-6">
          <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="flex flex-1 md:flex-none bg-panel-surface p-1 rounded-xl shadow-card" role="group" aria-label={P.filterLabel}>
            <button onClick={() => setFilter('pendiente')} className={`flex-1 md:flex-none px-4 py-2 text-sm font-medium rounded-lg transition-colors duration-150 ${filter === 'pendiente' ? 'bg-panel-raised text-brand-cream ring-1 ring-panel-line2' : 'text-panel-muted hover:text-brand-cream'}`}>{P.pending}</button>
            <button onClick={() => setFilter('pagados')} className={`flex-1 md:flex-none px-4 py-2 text-sm font-medium rounded-lg transition-colors duration-150 ${filter === 'pagados' ? 'bg-panel-raised text-brand-cream ring-1 ring-panel-line2' : 'text-panel-muted hover:text-brand-cream'}`}>{P.paid}</button>
            <button onClick={() => setFilter('todos')} className={`flex-1 md:flex-none px-4 py-2 text-sm font-medium rounded-lg transition-colors duration-150 ${filter === 'todos' ? 'bg-panel-raised text-brand-cream ring-1 ring-panel-line2' : 'text-panel-muted hover:text-brand-cream'}`}>{P.all}</button>
          </div>

          {/* Imprimir o guardar como PDF el estado de cuenta */}
          <div className="relative shrink-0">
            <button
              onClick={() => setIsPrintMenuOpen(o => !o)}
              disabled={loading}
              aria-haspopup="menu"
              aria-expanded={isPrintMenuOpen}
              aria-label={P.printAria}
              title={P.printTitle}
              className="panel-btn-secondary h-[46px] w-[46px] px-0"
            >
              <Printer className="h-[18px] w-[18px]" />
            </button>
            {isPrintMenuOpen && (
              <>
                <div className="fixed inset-0 z-30" onClick={() => setIsPrintMenuOpen(false)} />
                <div role="menu" className="absolute right-0 md:left-0 md:right-auto top-full mt-2 z-40 w-60 rounded-xl bg-panel-raised p-1.5 shadow-pop animate-pop-in">
                  <p className="px-3 pt-1.5 pb-2 text-[12px] font-medium text-panel-dim">{P.printTitle}</p>
                  {(['pendiente', 'pagados', 'todos'] as ReportFilter[]).map(f => (
                    <button
                      key={f}
                      role="menuitem"
                      onClick={() => printReport(f)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-sm font-medium text-brand-cream hover:bg-white/[0.06] focus-visible:outline-none focus-visible:bg-white/[0.06]"
                    >
                      <Printer className="h-4 w-4 text-panel-dim" /> {P.reportLabels[f]}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
          </div>
          {isAdminOrSupervisor && (
            <div className="flex gap-3 w-full md:w-auto">
              <button onClick={generateMonthlyPayments} disabled={isGenerating} className="panel-btn-secondary flex-1 md:flex-none">
                {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                {P.generateMonthly}
              </button>
              <button onClick={openCreateModal} className="panel-btn-primary flex-1 md:flex-none">
                <Plus className="h-4 w-4" /> {P.newCharge}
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

      {report && <PaymentsReport payments={payments} filter={report.filter} todayStr={todayStr} generatedAt={report.at} />}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
