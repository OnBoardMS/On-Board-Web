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
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-[#19212f] w-full max-w-xl rounded-3xl border border-white/10 shadow-2xl p-8 relative max-h-[90vh] overflow-y-auto animate-in zoom-in-95">
        <button onClick={onClose} className="absolute top-6 right-6 text-gray-400 hover:text-white"><X className="h-5 w-5" /></button>
        <h2 className="text-2xl font-display font-semibold text-brand-cream mb-6">{editingPayment ? "Editar Cobro" : "Registrar Cobro"}</h2>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <label className="block text-sm text-gray-400 mb-1">Cliente *</label>
            <div className="relative">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
              <input type="text" value={searchClient} onChange={e => { setSearchClient(e.target.value); setShowClientDrop(true); setClientId(""); }} onFocus={() => setShowClientDrop(true)} onBlur={() => setTimeout(() => setShowClientDrop(false), 200)} placeholder="Buscar cliente..." className="w-full bg-[#070a12] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors" required />
            </div>
            {showClientDrop && searchClient && (
              <div className="absolute z-10 w-full mt-1 bg-[#0f1520] border border-white/10 rounded-xl shadow-2xl max-h-40 overflow-y-auto animate-in fade-in slide-in-from-top-1">
                {filteredClients.length === 0 ? <div className="p-3 text-sm text-gray-500">No encontrado</div> : filteredClients.map(c => (
                  <button key={c.id} type="button" onClick={() => { setClientId(c.id); setSearchClient(c.nombre); setShowClientDrop(false); }} className="w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-white/5">{c.nombre}</button>
                ))}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Monto (USD) *</label>
              <div className="relative">
                <DollarSign className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                <input required type="number" step="0.01" value={monto} onChange={e => setMonto(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors" />
              </div>
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-1">Vencimiento *</label>
              <DatePickerMDY value={vence} onChange={setVence} required />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-gray-400 mb-1">Estado</label>
              <select value={estado} onChange={e => setEstado(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors">
                <option value="Pendiente">Pendiente</option>
                <option value="Pagado">Pagado</option>
              </select>
            </div>
            {estado === 'Pagado' && (
              <div>
                <label className="block text-sm text-gray-400 mb-1">Método de pago *</label>
                <select value={metodo} onChange={e => setMetodo(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors" required>
                  <option value="">Seleccionar...</option>
                  {PAYMENT_METHODS.map(m => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
            )}
          </div>

          {estado === 'Pagado' && (
            <div>
              <label className="block text-sm text-gray-400 mb-1">Fecha de Pago</label>
              <DatePickerMDY value={fechaPago} onChange={setFechaPago} />
            </div>
          )}

          <div>
            <label className="block text-sm text-gray-400 mb-1">Nota / Concepto</label>
            <input type="text" value={nota} onChange={e => setNota(e.target.value)} placeholder="Ej: Cuota mensual, pago de diseño..." className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors" />
          </div>

          <button disabled={isSaving || !clientId} type="submit" className="w-full mt-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-4 rounded-xl transition-colors disabled:opacity-50">
            {isSaving ? "Guardando..." : "Guardar Cobro"}
          </button>
        </form>
      </div>
    </div>
  );
}
