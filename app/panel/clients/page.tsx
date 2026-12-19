// app/panel/clients/page.tsx
"use client";

import { useEffect, useState, useMemo } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useRealtimeRefetch } from "@/hooks/useRealtimeRefetch";
import DeleteClientDialog from "@/components/clients/DeleteClientDialog";
import { Plus, Search, Users, X, Pencil, Trash2 } from "lucide-react";

type Client = {
  id: string;
  nombre: string;
  tipo: string;
  estado: string;
  billing_type: 'fixed' | 'occasional';
  contacto: string;
  telefono: string;
  servicios: string;
  cuota: number | null;
  dia_pago: number | null;
  notas: string;
};

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const supabase = useMemo(() => createClient(), []);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState<{ message: string, type: "success" | "error" } | null>(null);
  const [deleteDialog, setDeleteDialog] = useState<{ client: Client; mode: "delete" | "pause"; pagos: number | null } | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const [nombre, setNombre] = useState("");
  const [tipo, setTipo] = useState("Cliente nuevo");
  const [estado, setEstado] = useState("Activo");
  const [billingType, setBillingType] = useState<'fixed' | 'occasional'>('fixed');
  const [contacto, setContacto] = useState("");
  const [telefono, setTelefono] = useState("");
  const [servicios, setServicios] = useState("");
  const [cuota, setCuota] = useState("");
  const [diaPago, setDiaPago] = useState("");
  const [notas, setNotas] = useState("");

  useEffect(() => {
    fetchClients();
  }, [supabase]);

  // Helpers para actualizar la lista local sin volver a pedir todo
  const sortClients = (list: Client[]) => [...list].sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));
  const upsertClient = (row: Client) => setClients(prev => sortClients([...prev.filter(c => c.id !== row.id), row]));
  const removeClient = (id: string) => setClients(prev => prev.filter(c => c.id !== id));

  // Tiempo real: el evento ya trae la fila completa, no hace falta consultar de nuevo
  useRealtimeRefetch("clients", [{ table: "clients" }], (change) => {
    if (change.eventType === "DELETE") removeClient(change.old.id);
    else upsertClient(change.new as Client);
  }, 0);

  const fetchClients = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    const { data, error } = await supabase.from("clients").select("*").order("nombre", { ascending: true });
    if (!error && data) setClients(data);
    setLoading(false);
  };

  const openCreateModal = () => {
    setEditingClient(null);
    setNombre(""); setTipo("Cliente nuevo"); setEstado("Activo"); setBillingType('fixed');
    setContacto(""); setTelefono(""); setServicios(""); setCuota(""); setDiaPago(""); setNotas("");
    setIsModalOpen(true);
  };

  const openEditModal = (client: Client) => {
    setEditingClient(client);
    setNombre(client.nombre); setTipo(client.tipo || "Cliente nuevo"); setEstado(client.estado || "Activo");
    setBillingType(client.billing_type || 'fixed');
    setContacto(client.contacto || ""); setTelefono(client.telefono || ""); setServicios(client.servicios || "");
    setCuota(client.cuota?.toString() || ""); setDiaPago(client.dia_pago?.toString() || ""); setNotas(client.notas || "");
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const payload = {
      nombre, tipo, estado, billing_type: billingType,
      contacto, telefono, servicios,
      cuota: billingType === 'fixed' && cuota ? Number(cuota) : null,
      dia_pago: billingType === 'fixed' && diaPago ? Number(diaPago) : null,
      notas
    };

    if (editingClient) {
      const { data, error } = await supabase.from("clients").update(payload).eq("id", editingClient.id).select().single();
      if (error) setToast({ message: "Error al actualizar: " + error.message, type: "error" });
      else { if (data) upsertClient(data as Client); setToast({ message: "Cliente actualizado", type: "success" }); setIsModalOpen(false); }
    } else {
      const { data, error } = await supabase.from("clients").insert([payload]).select().single();
      if (error) setToast({ message: "Error al crear: " + error.message, type: "error" });
      else { if (data) upsertClient(data as Client); setToast({ message: "Cliente creado", type: "success" }); setIsModalOpen(false); }
    }
    setIsSaving(false);
  };

  // Un cliente con pagos no se borra (son el historial de cobros): se ofrece pausarlo.
  // La BD también lo impide (payments.client_id con ON DELETE RESTRICT).
  const openPauseDialog = (client: Client, pagos: number | null) => {
    if (client.estado === "Pausado") {
      setToast({ message: `No se puede eliminar "${client.nombre}": tiene pagos registrados y ya está Pausado.`, type: "error" });
      setDeleteDialog(null);
      return;
    }
    setDeleteDialog({ client, mode: "pause", pagos });
  };

  const handleDelete = async (client: Client) => {
    const { count, error: countError } = await supabase
      .from("payments").select("id", { count: "exact", head: true }).eq("client_id", client.id);
    if (countError) { setToast({ message: "Error al verificar los pagos: " + countError.message, type: "error" }); return; }
    if (count && count > 0) openPauseDialog(client, count);
    else setDeleteDialog({ client, mode: "delete", pagos: null });
  };

  const confirmDeleteDialog = async () => {
    if (!deleteDialog) return;
    const { client, mode } = deleteDialog;
    setIsProcessing(true);
    if (mode === "pause") {
      const { data, error } = await supabase.from("clients").update({ estado: "Pausado" }).eq("id", client.id).select().single();
      if (error) setToast({ message: "Error al actualizar: " + error.message, type: "error" });
      else { if (data) upsertClient(data as Client); setToast({ message: "Cliente cambiado a Pausado", type: "success" }); }
      setDeleteDialog(null);
    } else {
      const { error } = await supabase.from("clients").delete().eq("id", client.id);
      // 23503: se registró un pago entre la verificación y el borrado (la BD lo bloquea)
      if (error?.code === "23503") openPauseDialog(client, null);
      else {
        if (error) setToast({ message: "Error al eliminar: " + error.message, type: "error" });
        else { removeClient(client.id); setToast({ message: "Cliente eliminado", type: "success" }); }
        setDeleteDialog(null);
      }
    }
    setIsProcessing(false);
  };

  const filteredClients = clients.filter(c =>
    c.nombre.toLowerCase().includes(search.toLowerCase()) ||
    (c.contacto && c.contacto.toLowerCase().includes(search.toLowerCase())) ||
    (c.servicios && c.servicios.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <>
      <PanelNavbar title="Mesa de Trabajo - Clientes" />
      
      <div className="p-8 max-w-7xl mx-auto w-full">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div className="relative w-full max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
            <input type="text" placeholder="Buscar cliente, contacto o servicio..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full bg-[#19212f] border border-white/5 rounded-xl pl-11 pr-4 py-3 text-sm text-brand-cream focus:outline-none focus:border-blue-500" />
          </div>
          <button onClick={openCreateModal} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors shadow-lg shadow-blue-600/20">
            <Plus className="h-4 w-4" /> Nuevo Cliente
          </button>
        </div>

        <div className="bg-[#19212f] rounded-3xl border border-white/5 shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[800px]">
              <thead>
                <tr className="border-b border-white/5 bg-[#0f1520]">
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Cliente</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Contacto</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Servicios</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Cuota</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Estado</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading && clients.length === 0 ? (
                  [1, 2, 3].map(i => (
                    <tr key={i} className="animate-pulse border-b border-white/5">
                      <td colSpan={6} className="px-6 py-4"><div className="h-6 bg-white/5 rounded-md"></div></td>
                    </tr>
                  ))
                ) : filteredClients.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                        <Users className="h-12 w-12 mb-4 text-gray-600" />
                        <p className="text-lg font-medium text-brand-cream">No hay clientes aquí</p>
                        <p className="text-sm">Agrega el primero o cambia el término de búsqueda.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredClients.map(client => {
                    const isActive = client.estado === 'Activo';
                    const isPaused = client.estado === 'Pausado';
                    const isOccasional = client.billing_type === 'occasional';
                    return (
                      <tr key={client.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors group">
                        <td className="px-6 py-4">
                          <p className="text-brand-cream font-medium">{client.nombre}</p>
                          <p className="text-xs text-gray-500">{client.tipo}</p>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-300">
                          {client.contacto || '-'}
                          {client.telefono && <p className="text-xs text-gray-500">{client.telefono}</p>}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-300 max-w-[200px] truncate">{client.servicios || '-'}</td>
                        <td className="px-6 py-4 text-sm text-gray-300">
                          {isOccasional ? (
                            <span className="text-xs italic text-gray-500">No aplica</span>
                          ) : (
                            <>
                              {client.cuota ? `$${client.cuota}` : '-'}
                              {client.dia_pago && <p className="text-xs text-gray-500">Día {client.dia_pago}</p>}
                            </>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border ${
                            isActive ? 'bg-green-500/10 text-green-400 border-green-500/20' :
                            isPaused ? 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20' :
                            'bg-gray-500/10 text-gray-400 border-gray-500/20'
                          }`}>{client.estado}</span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-2 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
                            <button onClick={() => openEditModal(client)} className="p-2 text-gray-400 hover:text-blue-400 hover:bg-white/5 rounded-lg transition-colors">
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button onClick={() => handleDelete(client)} className="p-2 text-gray-400 hover:text-red-400 hover:bg-white/5 rounded-lg transition-colors">
                              <Trash2 className="h-4 w-4" />
                            </button>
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

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[#19212f] w-full max-w-2xl rounded-3xl border border-white/10 shadow-2xl p-8 relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setIsModalOpen(false)} className="absolute top-6 right-6 text-gray-400 hover:text-white"><X className="h-5 w-5" /></button>
            <h2 className="text-2xl font-display font-semibold text-brand-cream mb-6">{editingClient ? "Editar Cliente" : "Nuevo Cliente"}</h2>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm text-gray-400 mb-1">Nombre del negocio *</label>
                  <input required type="text" value={nombre} onChange={e => setNombre(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                </div>

                <div>
                  <label className="block text-sm text-gray-400 mb-1">Origen</label>
                  <select value={tipo} onChange={e => setTipo(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500">
                    <option value="Cliente nuevo">Cliente nuevo</option>
                    <option value="Cartera original">Cartera original</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Estado</label>
                  <select value={estado} onChange={e => setEstado(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500">
                    <option value="Activo">Activo</option>
                    <option value="Prospecto">Prospecto</option>
                    <option value="Pausado">Pausado</option>
                  </select>
                </div>

                {/* Tipo de cobro */}
                <div className="md:col-span-2">
                  <label className="block text-sm text-gray-400 mb-1">Modalidad de cobro</label>
                  <div className="flex gap-3">
                    <button type="button" onClick={() => setBillingType('fixed')} className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium border transition-colors ${billingType === 'fixed' ? 'bg-blue-600 border-blue-500 text-white' : 'bg-[#070a12] border-white/10 text-gray-400 hover:border-white/20'}`}>
                      Cuota fija mensual
                    </button>
                    <button type="button" onClick={() => setBillingType('occasional')} className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium border transition-colors ${billingType === 'occasional' ? 'bg-blue-600 border-blue-500 text-white' : 'bg-[#070a12] border-white/10 text-gray-400 hover:border-white/20'}`}>
                      Cliente puntual
                    </button>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">
                    {billingType === 'fixed'
                      ? 'Este cliente aparecerá en "Generar cobros del mes".'
                      : 'Solo para trabajos puntuales. No se genera cobro automático.'}
                  </p>
                </div>

                <div>
                  <label className="block text-sm text-gray-400 mb-1">Persona de contacto</label>
                  <input type="text" value={contacto} onChange={e => setContacto(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Teléfono</label>
                  <input type="tel" value={telefono} onChange={e => setTelefono(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm text-gray-400 mb-1">Servicios que recibe</label>
                  <input type="text" value={servicios} onChange={e => setServicios(e.target.value)} placeholder="Reels, uniformes, jingle, stickers…" className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                </div>

                {/* Solo si es cliente fijo */}
                {billingType === 'fixed' && (
                  <>
                    <div>
                      <label className="block text-sm text-gray-400 mb-1">Cuota mensual (USD)</label>
                      <input type="number" step="0.01" value={cuota} onChange={e => setCuota(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                    </div>
                    <div>
                      <label className="block text-sm text-gray-400 mb-1">Día de pago (1-31)</label>
                      <input type="number" min="1" max="31" value={diaPago} onChange={e => setDiaPago(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                    </div>
                  </>
                )}

                <div className="md:col-span-2">
                  <label className="block text-sm text-gray-400 mb-1">Notas</label>
                  <textarea rows={3} value={notas} onChange={e => setNotas(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 resize-none" />
                </div>
              </div>

              <button disabled={isSaving} type="submit" className="w-full mt-6 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-4 rounded-xl transition-colors disabled:opacity-50">
                {isSaving ? "Guardando..." : (editingClient ? "Guardar Cambios" : "Crear Cliente")}
              </button>
            </form>
          </div>
        </div>
      )}

      {deleteDialog && (
        <DeleteClientDialog
          clientName={deleteDialog.client.nombre}
          mode={deleteDialog.mode}
          paymentsCount={deleteDialog.pagos}
          isProcessing={isProcessing}
          onCancel={() => setDeleteDialog(null)}
          onConfirm={confirmDeleteDialog}
        />
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}