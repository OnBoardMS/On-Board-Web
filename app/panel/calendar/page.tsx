// app/panel/calendar/page.tsx
"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { 
  ChevronLeft, ChevronRight, Plus, X, Loader2, Clock, MapPin, Search, User, AlertTriangle 
} from "lucide-react";

type Visit = {
  id: string;
  titulo: string;
  client_id: string | null;
  fecha: string;
  hora: string | null;
  assigned_to: string | null;
  lugar: string | null;
  notas: string | null;
  client?: { nombre: string };
  assigned?: { first_name: string; last_name: string };
};

type ClientOption = { id: string; nombre: string };
type ProfileOption = { id: string; first_name: string; last_name: string };

const getMonday = (d: Date) => {
  const day = d.getDay();
  const diff = d.getDate() - day + (day === 0 ? -6 : 1);
  return new Date(d.setDate(diff));
};

const addDays = (date: Date, days: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

const formatIso = (date: Date) => {
  const offset = date.getTimezoneOffset();
  const adjustedDate = new Date(date.getTime() - (offset * 60 * 1000));
  return adjustedDate.toISOString().split('T')[0];
};

export default function CalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [visits, setVisits] = useState<Visit[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingForm, setLoadingForm] = useState(true);

  const supabase = useMemo(() => createClient(), []);
  const { user, profile, loading: sessionLoading } = useSession();
  
  const isAdminOrSupervisor = profile?.role === 'admin' || profile?.role === 'supervisor';
  const isDesigner = profile?.role === 'designer';

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVisit, setEditingVisit] = useState<Visit | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [toast, setToast] = useState<{ message: string, type: "success" | "error" } | null>(null);

  const [titulo, setTitulo] = useState("");
  const [clientId, setClientId] = useState("");
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");
  const [assignedTo, setAssignedTo] = useState("");
  const [lugar, setLugar] = useState("");
  const [notas, setNotas] = useState("");

  const [searchClient, setSearchClient] = useState("");
  const [showClientDrop, setShowClientDrop] = useState(false);
  const [searchUser, setSearchUser] = useState("");
  const [showUserDrop, setShowUserDrop] = useState(false);

  const weekDays = useMemo(() => {
    const monday = getMonday(currentDate);
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  }, [currentDate]);

  // 🚀 OPTIMIZACIÓN: Agrupamos las visitas por día para no filtrar en cada render
  const visitsByDate = useMemo(() => {
    const map: Record<string, Visit[]> = {};
    weekDays.forEach(day => map[formatIso(day)] = []);
    
    visits.forEach(visit => {
      if (map[visit.fecha]) {
        map[visit.fecha].push(visit);
      }
    });

    // Ordenamos las visitas de cada día por hora
    Object.keys(map).forEach(date => {
      map[date].sort((a, b) => (a.hora || '').localeCompare(b.hora || ''));
    });

    return map;
  }, [visits, weekDays]);

  const fetchVisits = useCallback(async (showLoading = true) => {
    if (!user) return;
    if (showLoading) setLoading(true);
    
    const startStr = formatIso(weekDays[0]);
    const endStr = formatIso(weekDays[6]);

    let query = supabase
      .from("visits")
      .select(`*, client:clients(nombre), assigned:profiles(first_name, last_name)`)
      .gte("fecha", startStr)
      .lte("fecha", endStr)
      .order("hora", { ascending: true });

    if (isDesigner && profile?.id) {
      query = query.eq('assigned_to', profile.id);
    }

    const { data: visitsData } = await query;
    if (visitsData) setVisits(visitsData as any[]);
    setLoading(false);
  }, [supabase, weekDays, isDesigner, profile?.id, user]);

  useEffect(() => {
    fetchVisits();
  }, [fetchVisits]);

  useEffect(() => {
    if (sessionLoading) return;

    const fetchFormData = async () => {
      if (!user) { setLoadingForm(false); return; }
      setLoadingForm(true);

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setLoadingForm(false); return; }

      if (isAdminOrSupervisor) {
        const { data: clientsData } = await supabase.from("clients").select("id, nombre").order("nombre");
        const { data: profilesData } = await supabase.from("profiles").select("id, first_name, last_name").neq("role", "pending").order("first_name");
        
        if (clientsData) setClients(clientsData);
        if (profilesData) setProfiles(profilesData);
      }
      setLoadingForm(false);
    };

    fetchFormData();
  }, [supabase, user, isAdminOrSupervisor, sessionLoading]);

  // Realtime Blindado y Limpio
  useEffect(() => {
    const channelName = `visits-changes-${Math.random().toString(36).substring(7)}`;
    const channel = supabase
      .channel(channelName)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'visits' }, () => {
        fetchVisits(false);
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [supabase, fetchVisits]);

  const changeWeek = (offset: number) => {
    setCurrentDate(addDays(currentDate, offset * 7));
  };

  const openCreateModal = (presetDate = "") => {
    setEditingVisit(null);
    setTitulo(""); setClientId(""); setSearchClient(""); 
    setFecha(presetDate || formatIso(new Date())); setHora(""); 
    setAssignedTo(""); setSearchUser(""); setLugar(""); setNotas("");
    setIsModalOpen(true);
  };

  const openEditModal = (visit: Visit) => {
    setEditingVisit(visit);
    setTitulo(visit.titulo); setClientId(visit.client_id || ""); setSearchClient(visit.client?.nombre || "");
    setFecha(visit.fecha); setHora(visit.hora || ""); 
    setAssignedTo(visit.assigned_to || ""); setSearchUser(visit.assigned ? `${visit.assigned.first_name} ${visit.assigned.last_name}` : "");
    setLugar(visit.lugar || ""); setNotas(visit.notas || "");
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const payload = {
      titulo, client_id: clientId || null, fecha, hora: hora || null,
      assigned_to: assignedTo || null, lugar: lugar || null, notas: notas || null
    };

    // Buscamos el nombre del cliente y del asignado para la interfaz optimista
    const currentClient = clients.find(c => c.id === clientId);
    const currentProfile = profiles.find(p => p.id === assignedTo);

    if (editingVisit) {
      // 🚀 ACTUALIZACIÓN OPTIMISTA
      const updatedVisit: Visit = {
        ...editingVisit,
        ...payload,
        client: currentClient ? { nombre: currentClient.nombre } : undefined,
        assigned: currentProfile ? { first_name: currentProfile.first_name, last_name: currentProfile.last_name } : undefined
      };
      
      setVisits(prev => prev.map(v => v.id === editingVisit.id ? updatedVisit : v));
      setIsModalOpen(false);
      
      const { error } = await supabase.from("visits").update(payload).eq("id", editingVisit.id);
      if (error) {
        setToast({ message: "Error al actualizar: " + error.message, type: "error" });
        fetchVisits(false); // Revertir si falla
      } else {
        setToast({ message: "Visita actualizada", type: "success" });
      }
    } else {
      // 🚀 CREACIÓN OPTIMISTA (El ID será temporal hasta que Realtime lo actualice)
      const tempId = `temp-${Date.now()}`;
      const newVisit: Visit = {
        id: tempId,
        ...payload,
        client: currentClient ? { nombre: currentClient.nombre } : undefined,
        assigned: currentProfile ? { first_name: currentProfile.first_name, last_name: currentProfile.last_name } : undefined
      };

      setVisits(prev => [...prev, newVisit]);
      setIsModalOpen(false);

      const { error } = await supabase.from("visits").insert([payload]);
      if (error) {
        setToast({ message: "Error al crear: " + error.message, type: "error" });
        setVisits(prev => prev.filter(v => v.id !== tempId)); // Revertir
      } else {
        setToast({ message: "Visita agendada", type: "success" });
      }
    }
    setIsSaving(false);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    
    // 🚀 BORRADO OPTIMISTA
    const backup = [...visits];
    setVisits(prev => prev.filter(v => v.id !== deleteTarget));
    setDeleteTarget(null);
    
    const { error } = await supabase.from("visits").delete().eq("id", deleteTarget);
    if (error) {
      setToast({ message: "Error al eliminar", type: "error" });
      setVisits(backup); // Revertir si falla
    } else {
      setToast({ message: "Visita eliminada", type: "success" });
    }
    setIsDeleting(false);
  };

  const filteredClients = clients.filter(c => c.nombre.toLowerCase().includes(searchClient.toLowerCase()));
  const filteredUsers = profiles.filter(p => `${p.first_name} ${p.last_name}`.toLowerCase().includes(searchUser.toLowerCase()));
  
  const todayStr = formatIso(new Date());

  return (
    <>
      <PanelNavbar title="Agenda y Visitas" />
      
      <div className="p-8 max-w-[1400px] mx-auto w-full overflow-x-hidden">
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div className="flex items-center gap-4 bg-[#19212f] p-1.5 rounded-xl border border-white/5">
            <button onClick={() => changeWeek(-1)} className="p-2 hover:bg-white/5 rounded-lg transition-colors text-gray-400 hover:text-white"><ChevronLeft className="h-5 w-5" /></button>
            <button onClick={() => setCurrentDate(new Date())} className="px-4 py-2 text-sm font-medium text-brand-cream hover:bg-white/5 rounded-lg transition-colors">Hoy</button>
            <button onClick={() => changeWeek(1)} className="p-2 hover:bg-white/5 rounded-lg transition-colors text-gray-400 hover:text-white"><ChevronRight className="h-5 w-5" /></button>
          </div>
          
          <div className="text-center">
            <h2 className="text-lg font-semibold text-brand-cream capitalize">
              {weekDays[0].toLocaleDateString('es-ES', { month: 'long', day: 'numeric' })} - {weekDays[6].toLocaleDateString('es-ES', { month: 'long', day: 'numeric' })}
            </h2>
          </div>

          {isAdminOrSupervisor && (
            <button onClick={() => openCreateModal()} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors shadow-lg shadow-blue-600/20">
              <Plus className="h-4 w-4" /> Nueva Visita
            </button>
          )}
        </div>

        {loading && visits.length === 0 ? (
          <div className="flex justify-center items-center py-32"><Loader2 className="w-10 h-10 text-blue-500 animate-spin" /></div>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-4 snap-x">
            {weekDays.map((day) => {
              const dateStr = formatIso(day);
              const isToday = dateStr === todayStr;
              
              // 🚀 Usamos el mapa pre-calculado
              const dayVisits = visitsByDate[dateStr] || [];

              return (
                <div key={dateStr} className="min-w-[280px] w-[280px] shrink-0 flex flex-col gap-3 snap-start">
                  <div className={`p-3 rounded-2xl border text-center transition-colors ${isToday ? 'bg-blue-600/10 border-blue-500/30' : 'bg-[#19212f] border-white/5'}`}>
                    <p className={`text-xs font-medium uppercase tracking-wider ${isToday ? 'text-blue-400' : 'text-gray-400'}`}>
                      {day.toLocaleDateString('es-ES', { weekday: 'long' })}
                    </p>
                    <p className={`text-2xl font-bold mt-1 ${isToday ? 'text-blue-400' : 'text-brand-cream'}`}>
                      {day.getDate()}
                    </p>
                  </div>

                  <div className="flex-1 flex flex-col gap-2">
                    {dayVisits.length === 0 ? (
                      <div className="h-full min-h-[100px] border-2 border-dashed border-white/5 rounded-2xl flex items-center justify-center text-xs text-gray-500">
                        Sin eventos
                      </div>
                    ) : (
                      dayVisits.map(visit => (
                        <div 
                          key={visit.id} 
                          className={`bg-[#19212f] p-3 rounded-2xl border border-white/5 hover:border-blue-500/30 transition-all group cursor-pointer ${visit.id.startsWith('temp-') ? 'opacity-50 pointer-events-none' : ''}`} 
                          onClick={() => openEditModal(visit)}
                        >
                          <div className="flex justify-between items-start mb-1">
                            <span className="text-[10px] font-bold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md flex items-center gap-1">
                              <Clock className="h-3 w-3" /> {visit.hora ? visit.hora.slice(0, 5) : 'Todo el día'}
                            </span>
                            {isAdminOrSupervisor && !visit.id.startsWith('temp-') && (
                              <button onClick={(e) => { e.stopPropagation(); setDeleteTarget(visit.id); }} className="text-gray-500 hover:text-red-400 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          <h4 className="text-sm font-semibold text-brand-cream line-clamp-2">{visit.titulo}</h4>
                          <p className="text-xs text-gray-400 mt-1 truncate">{visit.client?.nombre || 'Sin cliente'}</p>
                          
                          <div className="flex flex-wrap gap-1.5 mt-2">
                            {visit.assigned && (
                              <span className="text-[9px] text-gray-300 bg-white/5 px-1.5 py-0.5 rounded border border-white/5 flex items-center gap-1">
                                <User className="h-2.5 w-2.5" /> {visit.assigned.first_name}
                              </span>
                            )}
                            {visit.lugar && (
                              <span className="text-[9px] text-gray-300 bg-white/5 px-1.5 py-0.5 rounded border border-white/5 flex items-center gap-1">
                                <MapPin className="h-2.5 w-2.5" /> {visit.lugar}
                              </span>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                    
                    {isAdminOrSupervisor && (
                      <button onClick={() => openCreateModal(dateStr)} className="w-full py-2 border border-dashed border-white/5 hover:border-white/20 rounded-xl text-gray-500 hover:text-gray-300 text-xs font-medium flex items-center justify-center gap-1 transition-colors">
                        <Plus className="h-3 w-3" /> Agendar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {deleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#19212f] w-full max-w-sm rounded-3xl border border-white/10 shadow-2xl p-8 text-center animate-in zoom-in-95">
            <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="h-8 w-8 text-red-500" />
            </div>
            <h3 className="text-xl font-bold text-brand-cream mb-2">¿Eliminar visita?</h3>
            <p className="text-sm text-gray-400 mb-6">Esta acción no se puede deshacer y se borrará de la agenda del equipo.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-brand-cream text-sm font-medium rounded-xl transition-colors">Cancelar</button>
              <button onClick={confirmDelete} disabled={isDeleting} className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50">
                {isDeleting ? "Eliminando..." : "Sí, eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#19212f] w-full max-w-xl rounded-3xl border border-white/10 shadow-2xl p-8 relative max-h-[90vh] overflow-y-auto animate-in zoom-in-95">
            <button onClick={() => setIsModalOpen(false)} className="absolute top-6 right-6 text-gray-400 hover:text-white"><X className="h-5 w-5" /></button>
            <h2 className="text-2xl font-display font-semibold text-brand-cream mb-6">{editingVisit ? "Editar Visita" : "Agendar Visita"}</h2>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1">¿Qué se hará? *</label>
                <input required type="text" value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Ej: Grabación de reels" className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors" />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Fecha *</label>
                  <input required type="date" value={fecha} onChange={e => setFecha(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors [color-scheme:dark]" />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Hora</label>
                  <input type="time" value={hora} onChange={e => setHora(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors [color-scheme:dark]" />
                </div>
              </div>

              <div className="relative">
                <label className="block text-sm text-gray-400 mb-1">Cliente</label>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                  <input type="text" value={searchClient} onChange={e => { setSearchClient(e.target.value); setShowClientDrop(true); setClientId(""); }} onFocus={() => setShowClientDrop(true)} onBlur={() => setTimeout(() => setShowClientDrop(false), 200)} placeholder={loadingForm ? "Cargando clientes..." : "Buscar cliente..."} className="w-full bg-[#070a12] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors" disabled={loadingForm} />
                </div>
                {showClientDrop && searchClient && !loadingForm && (
                  <div className="absolute z-10 w-full mt-1 bg-[#0f1520] border border-white/10 rounded-xl shadow-2xl max-h-40 overflow-y-auto animate-in fade-in slide-in-from-top-1">
                    {filteredClients.length === 0 ? <div className="p-3 text-sm text-gray-500">No encontrado</div> : filteredClients.map(c => (
                      <button key={c.id} type="button" onClick={() => { setClientId(c.id); setSearchClient(c.nombre); setShowClientDrop(false); }} className="w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-white/5">{c.nombre}</button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="relative">
                  <label className="block text-sm text-gray-400 mb-1">Responsable</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                    <input type="text" value={searchUser} onChange={e => { setSearchUser(e.target.value); setShowUserDrop(true); setAssignedTo(""); }} onFocus={() => setShowUserDrop(true)} onBlur={() => setTimeout(() => setShowUserDrop(false), 200)} placeholder={loadingForm ? "Cargando..." : "Buscar..."} className="w-full bg-[#070a12] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors" disabled={loadingForm} />
                  </div>
                  {showUserDrop && searchUser && !loadingForm && (
                    <div className="absolute z-10 w-full mt-1 bg-[#0f1520] border border-white/10 rounded-xl shadow-2xl max-h-40 overflow-y-auto animate-in fade-in slide-in-from-top-1">
                      {filteredUsers.length === 0 ? <div className="p-3 text-sm text-gray-500">No encontrado</div> : filteredUsers.map(p => (
                        <button key={p.id} type="button" onClick={() => { setAssignedTo(p.id); setSearchUser(`${p.first_name} ${p.last_name}`); setShowUserDrop(false); }} className="w-full text-left px-4 py-2 text-sm text-gray-300 hover:bg-white/5">{p.first_name} {p.last_name}</button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Lugar</label>
                  <input type="text" value={lugar} onChange={e => setLugar(e.target.value)} placeholder="Ej: Oficina, Zoom..." className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors" />
                </div>
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1">Notas adicionales</label>
                <textarea rows={3} value={notas} onChange={e => setNotas(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors resize-none" />
              </div>

              <button disabled={isSaving} type="submit" className="w-full mt-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-4 rounded-xl transition-colors disabled:opacity-50">
                {isSaving ? "Guardando..." : "Guardar Visita"}
              </button>
            </form>
          </div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}