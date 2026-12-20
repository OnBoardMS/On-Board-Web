// app/panel/clients/page.tsx
"use client";

import { useEffect, useState, useMemo } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useRealtimeRefetch } from "@/hooks/useRealtimeRefetch";
import DeleteClientDialog from "@/components/clients/DeleteClientDialog";
import { Plus, Search, Users, X, Pencil, Trash2 } from "lucide-react";
import { usePanelT } from "@/hooks/usePanelT";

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
  dia_pago_2: number | null;
  notas: string;
};

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const supabase = useMemo(() => createClient(), []);
  const { t } = usePanelT();
  const C = t.clients;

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
  const [twicePerMonth, setTwicePerMonth] = useState(false);
  const [diaPago2, setDiaPago2] = useState("");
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
    setTwicePerMonth(false); setDiaPago2("");
    setIsModalOpen(true);
  };

  const openEditModal = (client: Client) => {
    setEditingClient(client);
    setNombre(client.nombre); setTipo(client.tipo || "Cliente nuevo"); setEstado(client.estado || "Activo");
    setBillingType(client.billing_type || 'fixed');
    setContacto(client.contacto || ""); setTelefono(client.telefono || ""); setServicios(client.servicios || "");
    setCuota(client.cuota?.toString() || ""); setDiaPago(client.dia_pago?.toString() || ""); setNotas(client.notas || "");
    setTwicePerMonth(!!client.dia_pago_2); setDiaPago2(client.dia_pago_2?.toString() || "");
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const twice = billingType === 'fixed' && twicePerMonth;
    if (twice && (!diaPago || !diaPago2)) { setToast({ message: C.needBothDays, type: "error" }); return; }
    if (twice && Number(diaPago) === Number(diaPago2)) { setToast({ message: C.sameDays, type: "error" }); return; }
    setIsSaving(true);
    const payload = {
      nombre, tipo, estado, billing_type: billingType,
      contacto, telefono, servicios,
      cuota: billingType === 'fixed' && cuota ? Number(cuota) : null,
      dia_pago: billingType === 'fixed' && diaPago ? Number(diaPago) : null,
      dia_pago_2: twice && diaPago2 ? Number(diaPago2) : null,
      notas
    };

    if (editingClient) {
      const { data, error } = await supabase.from("clients").update(payload).eq("id", editingClient.id).select().single();
      if (error) setToast({ message: C.updateError + error.message, type: "error" });
      else { if (data) upsertClient(data as Client); setToast({ message: C.updated, type: "success" }); setIsModalOpen(false); }
    } else {
      const { data, error } = await supabase.from("clients").insert([payload]).select().single();
      if (error) setToast({ message: C.createError + error.message, type: "error" });
      else { if (data) upsertClient(data as Client); setToast({ message: C.created, type: "success" }); setIsModalOpen(false); }
    }
    setIsSaving(false);
  };

  // Un cliente con pagos no se borra (son el historial de cobros): se ofrece pausarlo.
  // La BD también lo impide (payments.client_id con ON DELETE RESTRICT).
  const openPauseDialog = (client: Client, pagos: number | null) => {
    if (client.estado === "Pausado") {
      setToast({ message: C.cannotDeletePaused(client.nombre), type: "error" });
      setDeleteDialog(null);
      return;
    }
    setDeleteDialog({ client, mode: "pause", pagos });
  };

  const handleDelete = async (client: Client) => {
    const { count, error: countError } = await supabase
      .from("payments").select("id", { count: "exact", head: true }).eq("client_id", client.id);
    if (countError) { setToast({ message: C.checkPaymentsError + countError.message, type: "error" }); return; }
    if (count && count > 0) openPauseDialog(client, count);
    else setDeleteDialog({ client, mode: "delete", pagos: null });
  };

  const confirmDeleteDialog = async () => {
    if (!deleteDialog) return;
    const { client, mode } = deleteDialog;
    setIsProcessing(true);
    if (mode === "pause") {
      const { data, error } = await supabase.from("clients").update({ estado: "Pausado" }).eq("id", client.id).select().single();
      if (error) setToast({ message: C.updateError + error.message, type: "error" });
      else { if (data) upsertClient(data as Client); setToast({ message: C.paused, type: "success" }); }
      setDeleteDialog(null);
    } else {
      const { error } = await supabase.from("clients").delete().eq("id", client.id);
      // 23503: se registró un pago entre la verificación y el borrado (la BD lo bloquea)
      if (error?.code === "23503") openPauseDialog(client, null);
      else {
        if (error) setToast({ message: C.deleteError + error.message, type: "error" });
        else { removeClient(client.id); setToast({ message: C.deleted, type: "success" }); }
        setDeleteDialog(null);
      }
    }
    setIsProcessing(false);
  };

  // Días de pago para la lista: "día 15" o "días 15 y 31" (de menor a mayor)
  const payDaysText = (c: Client, short: boolean) => {
    if (!c.dia_pago) return null;
    if (!c.dia_pago_2) return short ? C.dayShort(c.dia_pago) : C.day(c.dia_pago);
    const [a, b] = [c.dia_pago, c.dia_pago_2].sort((x, y) => x - y);
    return short ? C.daysShort(a, b) : C.days(a, b);
  };

  const filteredClients = clients.filter(c =>
    c.nombre.toLowerCase().includes(search.toLowerCase()) ||
    (c.contacto && c.contacto.toLowerCase().includes(search.toLowerCase())) ||
    (c.servicios && c.servicios.toLowerCase().includes(search.toLowerCase()))
  );

  return (
    <>
      <PanelNavbar title="Mesa de Trabajo - Clientes" />
      
      <div className="px-4 pt-8 pb-24 md:px-10 md:py-10 max-w-[1280px] mx-auto w-full">
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 md:gap-4 mb-6 md:mb-8">
          <div className="relative w-full md:max-w-md">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
            <input type="text" placeholder={C.search} value={search} onChange={(e) => setSearch(e.target.value)} className="panel-input pl-11 bg-panel-surface" />
          </div>
          <button onClick={openCreateModal} className="panel-btn-primary shrink-0">
            <Plus className="h-4 w-4" /> {C.newClient}
          </button>
        </div>

        {/* Celular: tarjetas */}
        <div className="md:hidden space-y-3">
          {loading && clients.length === 0 ? (
            [1, 2, 3].map(i => <div key={i} className="h-28 rounded-2xl bg-panel-surface shadow-card animate-pulse" />)
          ) : filteredClients.length === 0 ? (
            <div className="panel-card flex flex-col items-center justify-center py-14 px-6 text-center">
              <div className="w-12 h-12 mb-3 rounded-2xl bg-blue-500/10 ring-1 ring-blue-400/20 flex items-center justify-center"><Users className="h-5 w-5 text-blue-400" /></div>
              <p className="font-display text-[17px] font-bold text-brand-cream">{C.empty}</p>
              <p className="mt-1 text-sm text-panel-muted">{C.emptyHint}</p>
            </div>
          ) : (
            filteredClients.map(client => {
              const isActive = client.estado === 'Activo';
              const isPaused = client.estado === 'Pausado';
              const isOccasional = client.billing_type === 'occasional';
              return (
                <div key={client.id} className="panel-card p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-display text-[16px] font-bold text-brand-cream truncate">{client.nombre}</p>
                      <p className="text-[12.5px] text-panel-dim">{t.clientOrigin[client.tipo] ?? client.tipo}</p>
                    </div>
                    <span className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                            isActive ? 'bg-state-ok/[0.12] text-state-ok' :
                            isPaused ? 'bg-state-warn/[0.12] text-state-warn' :
                            'bg-white/[0.06] text-panel-muted'
                          }`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{t.clientStatus[client.estado] ?? client.estado}</span>
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-[13px]">
                    <div className="min-w-0"><dt className="text-panel-dim text-[12px]">{C.contact}</dt><dd className="text-brand-cream/90 truncate">{client.contacto || '-'}</dd>{client.telefono && <dd className="text-panel-muted text-[12px] tabular-nums">{client.telefono}</dd>}</div>
                    <div><dt className="text-panel-dim text-[12px]">{C.fee}</dt><dd className="text-brand-cream/90 tabular-nums">{isOccasional ? <span className="text-panel-dim">{C.notApplicable}</span> : <>{client.cuota ? `$${client.cuota}` : '-'}{client.cuota && client.dia_pago_2 ? <span className="text-panel-muted"> ×2</span> : null}{client.dia_pago && <span className="text-panel-muted text-[12px]"> · {payDaysText(client, true)}</span>}</>}</dd></div>
                    {client.servicios && <div className="col-span-2 min-w-0"><dt className="text-panel-dim text-[12px]">{C.services}</dt><dd className="text-brand-cream/90 truncate">{client.servicios}</dd></div>}
                  </dl>
                  <div className="mt-3 pt-3 border-t border-panel-line flex justify-end gap-2">
                    <button onClick={() => openEditModal(client)} className="panel-btn-secondary py-2 px-3 text-[13px]"><Pencil className="h-3.5 w-3.5" /> {C.edit}</button>
                    <button onClick={() => handleDelete(client)} aria-label={C.deleteAria} className="panel-icon-btn h-9 w-9 hover:text-state-danger"><Trash2 className="h-4 w-4" /></button>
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
                  <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted">{C.client}</th>
                  <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted">{C.contact}</th>
                  <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted">{C.services}</th>
                  <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted">{C.fee}</th>
                  <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted">{C.status}</th>
                  <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted text-right">{C.actions}</th>
                </tr>
              </thead>
              <tbody>
                {loading && clients.length === 0 ? (
                  [1, 2, 3].map(i => (
                    <tr key={i} className="animate-pulse border-b border-panel-line">
                      <td colSpan={6} className="px-6 py-4"><div className="h-6 bg-white/[0.04] rounded-md"></div></td>
                    </tr>
                  ))
                ) : filteredClients.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <div className="flex flex-col items-center justify-center py-20 text-panel-muted">
                        <div className="w-12 h-12 mb-3 rounded-2xl bg-blue-500/10 ring-1 ring-blue-400/20 flex items-center justify-center"><Users className="h-5 w-5 text-blue-400" /></div>
                        <p className="font-display text-[17px] font-bold text-brand-cream">{C.empty}</p>
                        <p className="text-sm">{C.emptyHint}</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filteredClients.map(client => {
                    const isActive = client.estado === 'Activo';
                    const isPaused = client.estado === 'Pausado';
                    const isOccasional = client.billing_type === 'occasional';
                    return (
                      <tr key={client.id} className="border-b border-panel-line last:border-0 hover:bg-white/[0.025] transition-colors group">
                        <td className="px-6 py-4">
                          <p className="text-brand-cream font-semibold">{client.nombre}</p>
                          <p className="text-xs text-panel-dim">{t.clientOrigin[client.tipo] ?? client.tipo}</p>
                        </td>
                        <td className="px-6 py-4 text-sm text-brand-cream/85">
                          {client.contacto || '-'}
                          {client.telefono && <p className="text-xs text-panel-dim">{client.telefono}</p>}
                        </td>
                        <td className="px-6 py-4 text-sm text-brand-cream/85 max-w-[200px] truncate">{client.servicios || '-'}</td>
                        <td className="px-6 py-4 text-sm text-brand-cream/85">
                          {isOccasional ? (
                            <span className="text-xs text-panel-dim">{C.notApplicable}</span>
                          ) : (
                            <>
                              {client.cuota ? `$${client.cuota}` : '-'}
                              {client.cuota && client.dia_pago_2 ? <span className="text-panel-muted"> ×2</span> : null}
                              {client.dia_pago && <p className="text-xs text-panel-dim">{payDaysText(client, false)}</p>}
                            </>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                            isActive ? 'bg-state-ok/[0.12] text-state-ok' :
                            isPaused ? 'bg-state-warn/[0.12] text-state-warn' :
                            'bg-white/[0.06] text-panel-muted'
                          }`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{t.clientStatus[client.estado] ?? client.estado}</span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                            <button onClick={() => openEditModal(client)} aria-label={C.editAria} className="panel-icon-btn hover:text-blue-400">
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button onClick={() => handleDelete(client)} aria-label={C.deleteAria} className="panel-icon-btn hover:text-state-danger">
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
        <div className="panel-overlay z-50">
          <div className="panel-modal w-full max-w-2xl p-6 sm:p-8 relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setIsModalOpen(false)} aria-label={t.common.close} className="panel-icon-btn absolute top-5 right-5"><X className="h-5 w-5" /></button>
            <h2 className="text-2xl font-display font-bold tracking-[-0.02em] text-brand-cream mb-6">{editingClient ? C.editClient : C.newClient}</h2>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-5">
                <div className="md:col-span-2">
                  <label className="panel-label">{C.businessName}</label>
                  <input required type="text" value={nombre} onChange={e => setNombre(e.target.value)} className="panel-input" />
                </div>

                <div>
                  <label className="panel-label">{C.origin}</label>
                  <select value={tipo} onChange={e => setTipo(e.target.value)} className="panel-input">
                    <option value="Cliente nuevo">{t.clientOrigin["Cliente nuevo"]}</option>
                    <option value="Cartera original">{t.clientOrigin["Cartera original"]}</option>
                  </select>
                </div>
                <div>
                  <label className="panel-label">{C.status}</label>
                  <select value={estado} onChange={e => setEstado(e.target.value)} className="panel-input">
                    <option value="Activo">{t.clientStatus.Activo}</option>
                    <option value="Prospecto">{t.clientStatus.Prospecto}</option>
                    <option value="Pausado">{t.clientStatus.Pausado}</option>
                  </select>
                </div>

                {/* Tipo de cobro */}
                <div className="md:col-span-2">
                  <label className="panel-label">{C.billing}</label>
                  <div className="flex gap-3">
                    <button type="button" onClick={() => setBillingType('fixed')} className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium transition-[background-color,color,box-shadow] duration-150 ${billingType === 'fixed' ? 'bg-blue-500 text-white shadow-cta ring-1 ring-blue-400' : 'bg-panel-bg text-panel-muted ring-1 ring-panel-line2 hover:text-brand-cream'}`}>
                      {C.fixed}
                    </button>
                    <button type="button" onClick={() => setBillingType('occasional')} className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium transition-[background-color,color,box-shadow] duration-150 ${billingType === 'occasional' ? 'bg-blue-500 text-white shadow-cta ring-1 ring-blue-400' : 'bg-panel-bg text-panel-muted ring-1 ring-panel-line2 hover:text-brand-cream'}`}>
                      {C.occasional}
                    </button>
                  </div>
                  <p className="text-xs text-panel-dim mt-2">
                    {billingType === 'fixed'
                      ? C.fixedHint
                      : C.occasionalHint}
                  </p>
                </div>

                <div>
                  <label className="panel-label">{C.contactPerson}</label>
                  <input type="text" value={contacto} onChange={e => setContacto(e.target.value)} className="panel-input" />
                </div>
                <div>
                  <label className="panel-label">{C.phone}</label>
                  <input type="tel" value={telefono} onChange={e => setTelefono(e.target.value)} className="panel-input" />
                </div>

                <div className="md:col-span-2">
                  <label className="panel-label">{C.servicesLabel}</label>
                  <input type="text" value={servicios} onChange={e => setServicios(e.target.value)} placeholder={C.servicesPlaceholder} className="panel-input" />
                </div>

                {/* Solo si es cliente fijo */}
                {billingType === 'fixed' && (
                  <>
                    <div className="md:col-span-2">
                      <label className="panel-label">{C.frequency}</label>
                      <div className="flex gap-3">
                        <button type="button" onClick={() => setTwicePerMonth(false)} className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium transition-[background-color,color,box-shadow] duration-150 ${!twicePerMonth ? 'bg-blue-500 text-white shadow-cta ring-1 ring-blue-400' : 'bg-panel-bg text-panel-muted ring-1 ring-panel-line2 hover:text-brand-cream'}`}>
                          {C.onceMonth}
                        </button>
                        <button type="button" onClick={() => setTwicePerMonth(true)} className={`flex-1 py-2.5 px-4 rounded-xl text-sm font-medium transition-[background-color,color,box-shadow] duration-150 ${twicePerMonth ? 'bg-blue-500 text-white shadow-cta ring-1 ring-blue-400' : 'bg-panel-bg text-panel-muted ring-1 ring-panel-line2 hover:text-brand-cream'}`}>
                          {C.twiceMonth}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="panel-label">{twicePerMonth ? C.feePerPayment : C.monthlyFee}</label>
                      <input type="number" step="0.01" value={cuota} onChange={e => setCuota(e.target.value)} className="panel-input" />
                    </div>
                    <div>
                      <label className="panel-label">{twicePerMonth ? C.payDay1 : C.payDay}</label>
                      <input type="number" min="1" max="31" required={twicePerMonth} value={diaPago} onChange={e => setDiaPago(e.target.value)} className="panel-input" />
                    </div>
                    {twicePerMonth && (
                      <div>
                        <label className="panel-label">{C.payDay2}</label>
                        <input type="number" min="1" max="31" required value={diaPago2} onChange={e => setDiaPago2(e.target.value)} className="panel-input" />
                      </div>
                    )}
                    <p className={`text-xs text-panel-dim ${twicePerMonth ? 'self-end pb-3' : 'md:col-span-2 -mt-2'}`}>{C.lastDayHint}</p>
                  </>
                )}

                <div className="md:col-span-2">
                  <label className="panel-label">{C.notes}</label>
                  <textarea rows={3} value={notas} onChange={e => setNotas(e.target.value)} className="panel-input resize-none" />
                </div>
              </div>

              <button disabled={isSaving} type="submit" className="panel-btn-primary w-full mt-6 py-3.5">
                {isSaving ? t.common.saving : (editingClient ? C.saveChanges : C.createClient)}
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