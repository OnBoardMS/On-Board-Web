// components/payments/PaymentFormModal.tsx
"use client";

import { useState } from "react";
import { X, Search, DollarSign } from "lucide-react";
import { DatePickerMDY } from "@/components/DatePickerMDY";
import { PAYMENT_METHODS, todayISO, type Payment, type PaymentPayload, type BillingClient } from "@/utils/payments";

type Props = {
  /** Cobro a editar, o null para registrar uno nuevo. */
  editingPayment: Payment | null;
  clients: BillingClient[];
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (payload: PaymentPayload) => void;
  onError: (message: string) => void;
};

/** Modal de registrar / editar cobro. Se monta al abrirse, así su estado empieza limpio cada vez. */
export default function PaymentFormModal({ editingPayment, clients, isSaving, onClose, onSubmit, onError }: Props) {
  const [clientId, setClientId] = useState(editingPayment?.client_id ?? "");
  const [monto, setMonto] = useState(editingPayment ? editingPayment.monto.toString() : "");
  const [vence, setVence] = useState(editingPayment?.vence ?? "");
  const [estado, setEstado] = useState(editingPayment?.estado ?? "Pendiente");
  const [metodo, setMetodo] = useState(editingPayment?.metodo || "");
  const [fechaPago, setFechaPago] = useState(editingPayment?.fecha_pago || "");
  const [nota, setNota] = useState(editingPayment?.nota || "");
  const [searchClient, setSearchClient] = useState(editingPayment?.client?.nombre || "");
  const [showClientDrop, setShowClientDrop] = useState(false);

  const filteredClients = clients.filter(c => c.nombre.toLowerCase().includes(searchClient.toLowerCase()));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // El selector de fecha es de solo lectura y el navegador no valida su `required`
    if (!vence) {
      onError("Selecciona la fecha de vencimiento");
      return;
    }
    if (estado === 'Pagado' && !metodo) {
      onError("Selecciona el método de pago");
      return;
    }
    onSubmit({
      client_id: clientId, monto: Number(monto), vence, estado,
      metodo: estado === 'Pagado' ? metodo : null,
      fecha_pago: estado === 'Pagado' ? (fechaPago || todayISO()) : null,
      nota: nota || null,
      payment_type: editingPayment ? editingPayment.payment_type : 'extra',
    });
  };

  return (
    <div className="panel-overlay z-50">
      <div className="panel-modal w-full max-w-xl p-6 sm:p-8 relative max-h-[90vh] overflow-y-auto">
        <button onClick={onClose} aria-label="Cerrar" className="panel-icon-btn absolute top-5 right-5"><X className="h-5 w-5" /></button>
        <h2 className="text-2xl font-display font-bold tracking-[-0.02em] text-brand-cream mb-6">{editingPayment ? "Editar Cobro" : "Registrar Cobro"}</h2>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="relative">
            <label className="panel-label">Cliente *</label>
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
              <input type="text" value={searchClient} onChange={e => { setSearchClient(e.target.value); setShowClientDrop(true); setClientId(""); }} onFocus={() => setShowClientDrop(true)} onBlur={() => setTimeout(() => setShowClientDrop(false), 200)} placeholder="Buscar cliente..." className="panel-input pl-10" required />
            </div>
            {showClientDrop && searchClient && (
              <div className="absolute z-10 w-full mt-1.5 bg-panel-raised rounded-xl shadow-pop p-1 max-h-44 overflow-y-auto animate-pop-in origin-top">
                {filteredClients.length === 0 ? <div className="p-3 text-sm text-panel-dim">No encontrado</div> : filteredClients.map(c => (
                  <button key={c.id} type="button" onClick={() => { setClientId(c.id); setSearchClient(c.nombre); setShowClientDrop(false); }} className="w-full text-left rounded-lg px-3 py-2 text-sm text-brand-cream/90 hover:bg-white/[0.06]">{c.nombre}</button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-5">
            <div>
              <label className="panel-label">Monto (USD) *</label>
              <div className="relative">
                <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
                <input required type="number" step="0.01" value={monto} onChange={e => setMonto(e.target.value)} className="panel-input pl-10 tabular-nums" />
              </div>
            </div>
            <div>
              <label className="panel-label">Vencimiento *</label>
              <DatePickerMDY value={vence} onChange={setVence} required />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-5">
            <div>
              <label className="panel-label">Estado</label>
              <select value={estado} onChange={e => setEstado(e.target.value)} className="panel-input">
                <option value="Pendiente">Pendiente</option>
                <option value="Pagado">Pagado</option>
              </select>
            </div>
            {estado === 'Pagado' && (
              <div>
                <label className="panel-label">Método de pago *</label>
                <select value={metodo} onChange={e => setMetodo(e.target.value)} className="panel-input" required>
                  <option value="">Seleccionar...</option>
                  {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            )}
          </div>

          {estado === 'Pagado' && (
            <div>
              <label className="panel-label">Fecha de Pago</label>
              <DatePickerMDY value={fechaPago} onChange={setFechaPago} />
            </div>
          )}

          <div>
            <label className="panel-label">Nota / Concepto</label>
            <input type="text" value={nota} onChange={e => setNota(e.target.value)} placeholder="Ej: Cuota mensual, pago de diseño..." className="panel-input" />
          </div>

          <button disabled={isSaving || !clientId} type="submit" className="panel-btn-primary w-full mt-2 py-3.5">
            {isSaving ? "Guardando..." : "Guardar Cobro"}
          </button>
        </form>
      </div>
    </div>
  );
}
