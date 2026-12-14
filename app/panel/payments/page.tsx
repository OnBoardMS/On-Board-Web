// app/panel/payments/page.tsx
"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { 
  Plus, X, Loader2, Search, DollarSign, AlertTriangle, 
  CheckCircle2, Clock, CalendarDays, RefreshCw, Pencil, Trash2 
} from "lucide-react";

type Payment = {
  id: string;
  client_id: string;
  monto: number;
  vence: string;
  estado: string; // 'Pendiente' | 'Pagado'
  metodo: string | null;
  fecha_pago: string | null;
  nota: string | null;
  client?: { nombre: string };
};

type ClientOption = { id: string; nombre: string; cuota: number | null; dia_pago: number | null; estado: string };

export default function PaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingForm, setLoadingForm] = useState(true);
  
  const supabase = useMemo(() => createClient(), []);
  const { user, profile, loading: sessionLoading } = useSession();
  
  const isAdminOrSupervisor = profile?.role === 'admin' || profile?.role === 'supervisor';

  // Filtros
  const [filter, setFilter] = useState<'pendiente' | 'pagados' | 'todos'>('pendiente');

  // Estados del Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const [toast, setToast] = useState<{ message: string, type: "success" | "error" } | null>(null);

  // Form states
  const [clientId, setClientId] = useState("");
  const [monto, setMonto] = useState("");
  const [vence, setVence] = useState("");
  const [estado, setEstado] = useState("Pendiente");
  const [metodo, setMetodo] = useState("");
  const [fechaPago, setFechaPago] = useState("");
  const [nota, setNota] = useState("");

  const [searchClient, setSearchClient] = useState("");
  const [showClientDrop, setShowClientDrop] = useState(false);

  // Cargar Pagos
  const fetchPayments = useCallback(async (showLoading = true) => {
    if (!user) return;
    if (showLoading) setLoading(true);

    const { data, error } = await supabase
      .from("payments")
      .select(`*, client:clients(nombre)`)
      .order("vence", { ascending: true });

    if (!error && data) setPayments(data as Payment[]);
    setLoading(false);
  }, [supabase, user]);

  // Cargar Clientes (para el select del modal y generador)
  useEffect(() => {
    if (sessionLoading) return;

    const fetchFormData = async () => {
      if (!user) { setLoadingForm(false); return; }
      setLoadingForm(true);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setLoadingForm(false); return; }

      if (isAdminOrSupervisor) {
        const { data: clientsData } = await supabase
          .from("clients")
          .select("id, nombre, cuota, dia_pago, estado")
          .order("nombre");
        
        if (clientsData) setClients(clientsData as ClientOption[]);
      }
      setLoadingForm(false);
    };

    fetchFormData();
  }, [supabase, user, isAdminOrSupervisor, sessionLoading]);

  useEffect(() => {
    fetchPayments();
    
    // Tiempo real
    const channel = supabase.channel('payments-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'payments' }, () => fetchPayments(false))
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [supabase, fetchPayments]);

  // Generar Cobros del Mes
  const generateMonthlyPayments = async () => {
    if (!isAdminOrSupervisor) return;
    setIsGenerating(true);

    const today = new Date();
    const currentMonthStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`;
    let createdCount = 0;

    const activeClients = clients.filter(c => c.estado === 'Activo' && c.cuota && c.dia_pago);

    for (const client of activeClients) {
      // Verificamos si ya tiene un pago este mes
      const exists = payments.some(p => 
        p.client_id === client.id && p.vence.startsWith(currentMonthStr)
      );

      if (!exists) {
        const dueDateStr = `${currentMonthStr}-${String(client.dia_pago).padStart(2, '0')}`;
        
        const { error } = await supabase.from("payments").insert([{
          client_id: client.id,
          monto: client.cuota,
          vence: dueDateStr,
          estado: "Pendiente",
          nota: "Cuota mensual automática"
        }]);

        if (!error) createdCount++;
      }
    }

    setIsGenerating(false);
    if (createdCount > 0) {
      setToast({ message: `Se generaron ${createdCount} cobros automáticos`, type: "success" });
    } else {
      setToast({ message: "Todos los clientes activos ya tienen su cobro este mes", type: "error" });
    }
  };

  const openCreateModal = () => {
    setEditingPayment(null);
    setClientId(""); setSearchClient(""); setMonto(""); 
    setVence(""); setEstado("Pendiente"); setMetodo(""); setFechaPago(""); setNota("");
    setIsModalOpen(true);
  };

  const openEditModal = (payment: Payment) => {
    setEditingPayment(payment);
    setClientId(payment.client_id); setSearchClient(payment.client?.nombre || "");
    setMonto(payment.monto.toString()); setVence(payment.vence);
    setEstado(payment.estado); setMetodo(payment.metodo || ""); 
    setFechaPago(payment.fecha_pago || ""); setNota(payment.nota || "");
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);

    const payload = {
      client_id: clientId,
      monto: Number(monto),
      vence,
      estado,
      metodo: metodo || null,
      fecha_pago: fechaPago || null,
      nota: nota || null
    };

    if (editingPayment) {
      const { error } = await supabase.from("payments").update(payload).eq("id", editingPayment.id);
      if (error) setToast({ message: "Error al actualizar: " + error.message, type: "error" });
      else { setToast({ message: "Cobro actualizado", type: "success" }); setIsModalOpen(false); }
    } else {
      const { error } = await supabase.from("payments").insert([payload]);
      if (error) setToast({ message: "Error al crear: " + error.message, type: "error" });
      else { setToast({ message: "Cobro registrado", type: "success" }); setIsModalOpen(false); }
    }
    setIsSaving(false);
  };

  const markAsPaid = async (payment: Payment) => {
    const today = new Date().toISOString().split('T')[0];
    const { error } = await supabase.from("payments")
      .update({ estado: 'Pagado', fecha_pago: today })
      .eq("id", payment.id);
    
    if (!error) setToast({ message: "Marcado como pagado", type: "success" });
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const { error } = await supabase.from("payments").delete().eq("id", deleteTarget);
    if (error) setToast({ message: "Error al eliminar", type: "error" });
    else setToast({ message: "Cobro eliminado", type: "success" });
    setIsDeleting(false);
    setDeleteTarget(null);
  };

  // Cálculos
  const todayStr = new Date().toISOString().split('T')[0];
  const currentMonthStr = todayStr.slice(0, 7);

  const pendientes = payments.filter(p => p.estado !== 'Pagado');
  const totalPorCobrar = pendientes.reduce((acc, p) => acc + p.monto, 0);
  const vencidos = pendientes.filter(p => p.vence < todayStr);
  const totalVencido = vencidos.reduce((acc, p) => acc + p.monto, 0);
  const cobradosMes = payments.filter(p => p.estado === 'Pagado' && p.fecha_pago?.startsWith(currentMonthStr));
  const totalCobradoMes = cobradosMes.reduce((acc, p) => acc + p.monto, 0);

  const filteredPayments = payments.filter(p => {
    if (filter === 'pendiente') return p.estado !== 'Pagado';
    if (filter === 'pagados') return p.estado === 'Pagado';
    return true;
  });

  const filteredClients = clients.filter(c => c.nombre.toLowerCase().includes(searchClient.toLowerCase()));

  return (
    <>
      <PanelNavbar title="Pagos y Cobros" />
      
      <div className="p-8 max-w-[1400px] mx-auto w-full overflow-x-hidden">
        
        {/* TARJETAS DE RESUMEN */}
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

        {/* BARRA DE HERRAMIENTAS */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div className="flex bg-[#19212f] p-1.5 rounded-xl border border-white/5">
            <button onClick={() => setFilter('pendiente')} className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${filter === 'pendiente' ? 'bg-white/10 text-brand-cream' : 'text-gray-400 hover:text-white'}`}>Pendientes</button>
            <button onClick={() => setFilter('pagados')} className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${filter === 'pagados' ? 'bg-white/10 text-brand-cream' : 'text-gray-400 hover:text-white'}`}>Pagados</button>
            <button onClick={() => setFilter('todos')} className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${filter === 'todos' ? 'bg-white/10 text-brand-cream' : 'text-gray-400 hover:text-white'}`}>Todos</button>
          </div>

          {isAdminOrSupervisor && (
            <div className="flex gap-3 w-full md:w-auto">
              <button 
                onClick={generateMonthlyPayments} 
                disabled={isGenerating}
                className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-white/5 hover:bg-white/10 text-brand-cream px-4 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
              >
                {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                Generar Cobros del Mes
              </button>
              <button 
                onClick={openCreateModal} 
                className="flex-1 md:flex-none flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors shadow-lg shadow-blue-600/20"
              >
                <Plus className="h-4 w-4" /> Registrar Cobro
              </button>
            </div>
          )}
        </div>

        {/* TABLA DE PAGOS */}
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
                ) : filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="text-center py-20 text-gray-500">
                      No hay cobros en esta categoría.
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map(payment => {
                    const isLate = payment.estado !== 'Pagado' && payment.vence < todayStr;
                    return (
                      <tr key={payment.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group">
                        <td className="px-6 py-4">
                          <p className="text-brand-cream font-medium">{payment.client?.nombre || 'Sin cliente'}</p>
                          <p className="text-xs text-gray-500">{payment.nota || ''}</p>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-300">
                          {new Date(payment.vence + 'T00:00:00').toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </td>
                        <td className="px-6 py-4 text-sm font-semibold text-brand-cream">
                          ${payment.monto}
                        </td>
                        <td className="px-6 py-4">
                          {payment.estado === 'Pagado' ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20">
                              <CheckCircle2 className="h-3 w-3" /> Pagado
                            </span>
                          ) : isLate ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-red-500/10 text-red-400 border border-red-500/20">
                              <AlertTriangle className="h-3 w-3" /> Vencido
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-yellow-500/10 text-yellow-400 border border-yellow-500/20">
                              <Clock className="h-3 w-3" /> Pendiente
                            </span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                            {payment.estado !== 'Pagado' && isAdminOrSupervisor && (
                              <button onClick={() => markAsPaid(payment)} className="px-3 py-1.5 bg-green-500/10 text-green-400 hover:bg-green-500/20 rounded-lg text-xs font-medium transition-colors">
                                Marcar Pagado
                              </button>
                            )}
                            <button onClick={() => openEditModal(payment)} className="p-2 text-gray-400 hover:text-blue-400 hover:bg-white/5 rounded-lg"><Pencil className="h-4 w-4" /></button>
                            <button onClick={() => setDeleteTarget(payment.id)} className="p-2 text-gray-400 hover:text-red-400 hover:bg-white/5 rounded-lg"><Trash2 className="h-4 w-4" /></button>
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
      </div>

      {/* MODAL DE ELIMINAR */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#19212f] w-full max-w-sm rounded-3xl border border-white/10 shadow-2xl p-8 text-center animate-in zoom-in-95">
            <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="h-8 w-8 text-red-500" />
            </div>
            <h3 className="text-xl font-bold text-brand-cream mb-2">¿Eliminar cobro?</h3>
            <p className="text-sm text-gray-400 mb-6">Esta acción no se puede deshacer.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-brand-cream text-sm font-medium rounded-xl transition-colors">Cancelar</button>
              <button onClick={confirmDelete} disabled={isDeleting} className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50">
                {isDeleting ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CREAR/EDITAR */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#19212f] w-full max-w-xl rounded-3xl border border-white/10 shadow-2xl p-8 relative max-h-[90vh] overflow-y-auto animate-in zoom-in-95">
            <button onClick={() => setIsModalOpen(false)} className="absolute top-6 right-6 text-gray-400 hover:text-white"><X className="h-5 w-5" /></button>
            <h2 className="text-2xl font-display font-semibold text-brand-cream mb-6">{editingPayment ? "Editar Cobro" : "Registrar Cobro"}</h2>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="relative">
                <label className="block text-sm text-gray-400 mb-1">Cliente *</label>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                  <input 
                    type="text" 
                    value={searchClient} 
                    onChange={e => { setSearchClient(e.target.value); setShowClientDrop(true); setClientId(""); }} 
                    onFocus={() => setShowClientDrop(true)} 
                    onBlur={() => setTimeout(() => setShowClientDrop(false), 200)} 
                    placeholder="Buscar cliente..." 
                    className="w-full bg-[#070a12] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors" 
                    required
                  />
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
                  <label className="block text-sm text-gray-400 mb-1">Fecha de Vencimiento *</label>
                  <input required type="date" value={vence} onChange={e => setVence(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors [color-scheme:dark]" />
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
                    <label className="block text-sm text-gray-400 mb-1">Fecha de Pago</label>
                    <input type="date" value={fechaPago} onChange={e => setFechaPago(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors [color-scheme:dark]" />
                  </div>
                )}
              </div>

              {estado === 'Pagado' && (
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Método de Pago</label>
                  <select value={metodo} onChange={e => setMetodo(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors">
                    <option value="">Seleccionar...</option>
                    <option value="Zelle">Zelle</option>
                    <option value="Efectivo">Efectivo</option>
                    <option value="Tarjeta">Tarjeta</option>
                    <option value="Transferencia">Transferencia</option>
                    <option value="Cheque">Cheque</option>
                    <option value="Otro">Otro</option>
                  </select>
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
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}