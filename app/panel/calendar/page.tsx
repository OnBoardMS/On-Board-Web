// app/panel/calendar/page.tsx
"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { useRealtimeRefetch } from "@/hooks/useRealtimeRefetch";
import { formatShortMD, todayNashville, todayNashvilleAsDate, formatTime12h } from "@/utils/formatDate";
import { DatePickerMDY } from "@/components/DatePickerMDY";
import { TimePicker12h } from "@/components/TimePicker12h";
import { usePanelT } from "@/hooks/usePanelT";
import { assigneeLabel } from "@/utils/visits";
import { 
  ChevronLeft, ChevronRight, Plus, X, Loader2, Clock, MapPin, Search, User, AlertTriangle, Calendar as CalendarIcon 
} from "lucide-react";

type Visit = {
  id: string; titulo: string; client_id: string | null; fecha: string;
  hora: string | null; assigned_ids: string[] | null; lugar: string | null;
  notas: string | null; client?: { nombre: string };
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
  const [currentDate, setCurrentDate] = useState(todayNashvilleAsDate);
  // La semana del título se muestra ya en el navegador: la página se arma de antemano en el servidor (el día en
  // que se publicó) y ese título no coincidiría con la semana de hoy (error de React #425/#422).
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);
  const [visits, setVisits] = useState<Visit[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingForm, setLoadingForm] = useState(true);

  const supabase = useMemo(() => createClient(), []);
  const { user, profile, loading: sessionLoading } = useSession();
  const { t, language } = usePanelT();
  const A = t.calendar;
  const isAdminOrSupervisor = profile?.role === 'admin' || profile?.role === 'supervisor' || profile?.role === 'developer';
  const isDesigner = profile?.role === 'designer' || profile?.role === 'filmmaker';

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVisit, setEditingVisit] = useState<Visit | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState<{ message: string, type: "success" | "error" } | null>(null);

  const [isJumpOpen, setIsJumpOpen] = useState(false);
  const [jumpDate, setJumpDate] = useState("");

  const [titulo, setTitulo] = useState("");
  const [clientId, setClientId] = useState("");
  const [fecha, setFecha] = useState("");
  const [hora, setHora] = useState("");
  const [assignedIds, setAssignedIds] = useState<string[]>([]);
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

  const VISIT_SELECT = `*, client:clients(nombre)`;

  // Mismo orden que la consulta: por hora, y las visitas sin hora al final
  const sortVisits = (list: any[]) =>
    [...list].sort((a, b) => {
      if (!a.hora && !b.hora) return 0;
      if (!a.hora) return 1;
      if (!b.hora) return -1;
      return a.hora < b.hora ? -1 : a.hora > b.hora ? 1 : 0;
    });

  // Trae SOLO una visita (con cliente y asignado) y la inserta/actualiza/quita en la semana mostrada
  const syncVisit = useCallback(async (id: string) => {
    const { data } = await supabase.from("visits").select(VISIT_SELECT).eq("id", id).maybeSingle();
    const inWeek = !!data && data.fecha >= formatIso(weekDays[0]) && data.fecha <= formatIso(weekDays[6]);
    const visible = inWeek && !(isDesigner && profile?.id && !(data!.assigned_ids || []).includes(profile.id));
    setVisits(prev => {
      const rest = prev.filter(v => v.id !== id);
      return visible ? sortVisits([...rest, data as any]) : rest;
    });
  }, [supabase, weekDays, isDesigner, profile?.id]);

  const fetchVisits = useCallback(async (showLoading = true) => {
    if (!user) return;
    if (showLoading) setLoading(true);
    const startStr = formatIso(weekDays[0]);
    const endStr = formatIso(weekDays[6]);
    let query = supabase
      .from("visits")
      .select(VISIT_SELECT)
      .gte("fecha", startStr).lte("fecha", endStr)
      .order("hora", { ascending: true });
    if (isDesigner && profile?.id) query = query.contains('assigned_ids', [profile.id]);
    const { data } = await query;
    if (data) setVisits(data as any[]);
    setLoading(false);
  }, [supabase, weekDays, isDesigner, profile?.id, user]);

  useEffect(() => { fetchVisits(); }, [fetchVisits]);

  useEffect(() => {
    if (sessionLoading) return;
    const fetchFormData = async () => {
      if (!user) { setLoadingForm(false); return; }
      setLoadingForm(true);
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { setLoadingForm(false); return; }
      // Nombres del equipo: para mostrar a los responsables en las tarjetas (todos los roles)
      const { data: p } = await supabase.from("profiles").select("id, first_name, last_name").neq("role", "pending").order("first_name");
      if (p) setProfiles(p);
      if (isAdminOrSupervisor) {
        const { data: c } = await supabase.from("clients").select("id, nombre").order("nombre");
        if (c) setClients(c);
      }
      setLoadingForm(false);
    };
    fetchFormData();
  }, [supabase, user, isAdminOrSupervisor, sessionLoading]);

  // Tiempo real: solo se vuelve a pedir la visita que cambió
  useRealtimeRefetch("visits", [{ table: "visits" }], (change) => {
    if (change.eventType === "DELETE") setVisits(prev => prev.filter(v => v.id !== change.old.id));
    else if (change.new.id) syncVisit(change.new.id);
  }, 0);

  const changeWeek = (offset: number) => setCurrentDate(addDays(currentDate, offset * 7));

  const handleJumpToDate = () => {
    if (!jumpDate) return;
    setCurrentDate(new Date(jumpDate + 'T00:00:00'));
    setIsJumpOpen(false);
  };

  const openCreateModal = (presetDate = "") => {
    setEditingVisit(null);
    setTitulo(""); setClientId(""); setSearchClient("");
    setFecha(presetDate || todayNashville()); setHora("");
    setAssignedIds([]); setSearchUser(""); setLugar(""); setNotas("");
    setIsModalOpen(true);
  };

  const openEditModal = (visit: Visit) => {
    setEditingVisit(visit);
    setTitulo(visit.titulo); setClientId(visit.client_id || ""); setSearchClient(visit.client?.nombre || "");
    setFecha(visit.fecha); setHora(visit.hora || "");
    setAssignedIds(visit.assigned_ids || []); setSearchUser("");
    setLugar(visit.lugar || ""); setNotas(visit.notas || "");
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    // El selector de fecha es de solo lectura y el navegador no valida su `required`
    if (!fecha) {
      setToast({ message: A.pickDate, type: "error" });
      return;
    }
    setIsSaving(true);
    const payload = { titulo, client_id: clientId || null, fecha, hora: hora || null, assigned_ids: assignedIds, lugar: lugar || null, notas: notas || null };
    if (editingVisit) {
      const { error } = await supabase.from("visits").update(payload).eq("id", editingVisit.id);
      if (error) setToast({ message: t.common.errorPrefix + error.message, type: "error" });
      else { syncVisit(editingVisit.id); setToast({ message: A.updated, type: "success" }); setIsModalOpen(false); }
    } else {
      const { data: created, error } = await supabase.from("visits").insert([payload]).select("id").single();
      if (error) setToast({ message: t.common.errorPrefix + error.message, type: "error" });
      else { if (created) syncVisit(created.id); setToast({ message: A.scheduled, type: "success" }); setIsModalOpen(false); }
    }
    setIsSaving(false);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const { error } = await supabase.from("visits").delete().eq("id", deleteTarget);
    if (error) setToast({ message: A.deleteError, type: "error" });
    else { setVisits(prev => prev.filter(v => v.id !== deleteTarget)); setToast({ message: A.deleted, type: "success" }); }
    setIsDeleting(false);
    setDeleteTarget(null);
  };

  const filteredClients = clients.filter(c => c.nombre.toLowerCase().includes(searchClient.toLowerCase()));
  const filteredUsers = profiles.filter(p => !assignedIds.includes(p.id) && `${p.first_name} ${p.last_name}`.toLowerCase().includes(searchUser.toLowerCase()));
  const fullName = (p: ProfileOption) => `${p.first_name} ${p.last_name || ""}`.trim();
  const firstNames = Object.fromEntries(profiles.map(p => [p.id, p.first_name]));
  const profileById = Object.fromEntries(profiles.map(p => [p.id, p]));
  const todayStr = todayNashville();

  return (
    <>
      <PanelNavbar title="Agenda y Visitas" />
      
      <div className="px-4 pt-8 pb-24 md:px-10 md:py-10 max-w-[1440px] mx-auto w-full overflow-x-hidden">
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 md:gap-4 mb-6 md:mb-8">
          <div className="flex items-center gap-1 bg-panel-surface p-1 rounded-xl shadow-card">
            <button onClick={() => changeWeek(-1)} aria-label={A.prevWeek} className="panel-icon-btn h-9 w-9"><ChevronLeft className="h-5 w-5" /></button>
            <button onClick={() => setCurrentDate(todayNashvilleAsDate())} className="px-4 py-2 text-sm font-semibold text-brand-cream hover:bg-white/[0.06] rounded-lg transition-colors">{A.today}</button>
            <button onClick={() => changeWeek(1)} aria-label={A.nextWeek} className="panel-icon-btn h-9 w-9"><ChevronRight className="h-5 w-5" /></button>
            <button
              onClick={() => { setJumpDate(todayNashville()); setIsJumpOpen(true); }}
              className="ml-auto md:ml-1 px-3 py-2 text-sm font-medium text-panel-muted hover:text-brand-cream hover:bg-white/[0.06] rounded-lg transition-colors flex items-center gap-2"
              title={A.goToDateTitle}
            >
              <CalendarIcon className="h-4 w-4" />
              {A.goToDate}
            </button>
          </div>
          
          <div className="md:text-center">
            <h2 className="font-display text-xl font-bold tracking-[-0.015em] text-brand-cream tabular-nums">
              {mounted ? `${formatShortMD(formatIso(weekDays[0]))} - ${formatShortMD(formatIso(weekDays[6]))}` : "\u00a0"}
            </h2>
          </div>

          {isAdminOrSupervisor && (
            <button onClick={() => openCreateModal()} className="panel-btn-primary">
              <Plus className="h-4 w-4" /> {A.newVisit}
            </button>
          )}
        </div>

        {loading && visits.length === 0 ? (
          <div className="flex justify-center items-center py-32"><Loader2 className="w-6 h-6 text-blue-400 animate-spin" /></div>
        ) : (
          <div className="flex gap-3 xl:gap-2 2xl:gap-3 overflow-x-auto -mx-1 px-1 pt-1 pb-4 snap-x scroll-px-1">
            {weekDays.map((day) => {
              const dateStr = formatIso(day);
              const isToday = dateStr === todayStr;
              const dayVisits = visits.filter(v => v.fecha === dateStr);
              return (
                <div key={dateStr} className="w-[250px] shrink-0 xl:w-auto xl:flex-1 xl:min-w-0 flex flex-col gap-3 snap-start">
                  <div className={`px-4 xl:px-3 2xl:px-4 py-3 rounded-2xl flex items-center justify-between gap-2 transition-colors ${isToday ? 'bg-blue-500 shadow-cta' : 'bg-panel-surface shadow-card'}`}>
                    <div className="min-w-0">
                      <p className={`truncate text-[13px] font-semibold capitalize ${isToday ? 'text-white' : 'text-brand-cream'}`}>
                        {day.toLocaleDateString(language === 'en' ? 'en-US' : 'es-ES', { weekday: 'long' })}
                      </p>
                      <p className={`text-[11.5px] tabular-nums ${isToday ? 'text-white/75' : 'text-panel-dim'}`}>{isToday ? A.todayPrefix : ''}{formatShortMD(dateStr)}</p>
                    </div>
                    <p className={`shrink-0 font-display text-[28px] xl:text-[22px] 2xl:text-[28px] leading-none font-bold tabular-nums ${isToday ? 'text-white' : 'text-brand-cream'}`}>{day.getDate()}</p>
                  </div>

                  <div className="flex-1 flex flex-col gap-2">
                    {dayVisits.length === 0 ? (
                      <div className="min-h-[88px] border border-dashed border-panel-line2 rounded-2xl flex items-center justify-center text-xs text-panel-dim">{A.noEvents}</div>
                    ) : (
                      dayVisits.map(visit => (
                        <div key={visit.id} className="bg-panel-surface p-3.5 xl:p-3 2xl:p-3.5 rounded-2xl shadow-card hover:shadow-card-hover hover:-translate-y-0.5 transition-[box-shadow,transform] duration-200 ease-out group cursor-pointer" onClick={() => openEditModal(visit)}>
                          <div className="flex justify-between items-start mb-1">
                            <span className="text-[11.5px] font-semibold text-blue-400 bg-blue-500/10 px-2 py-0.5 rounded-md flex items-center gap-1 tabular-nums whitespace-nowrap">
                              <Clock className="h-3 w-3" /> {visit.hora ? formatTime12h(visit.hora) : t.common.allDay}
                            </span>
                            {isAdminOrSupervisor && (
                              <button onClick={(e) => { e.stopPropagation(); setDeleteTarget(visit.id); }} aria-label={A.deleteVisit} className="panel-icon-btn h-7 w-7 -mr-1.5 -mt-1 hover:text-state-danger opacity-100 md:opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity">
                                <X className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          <h4 className="mt-1.5 text-[14.5px] font-semibold leading-snug text-brand-cream line-clamp-2">{visit.titulo}</h4>
                          <p className="text-[13px] text-blue-400/90 mt-0.5 truncate">{visit.client?.nombre || t.common.noClient}</p>
                          <div className="flex flex-wrap gap-1.5 mt-2.5">
                            {assigneeLabel(visit.assigned_ids, firstNames) && <span className="text-[11px] text-panel-muted bg-white/[0.05] px-2 py-0.5 rounded-md flex items-center gap-1 max-w-full"><User className="h-3 w-3 shrink-0" /> <span className="truncate">{assigneeLabel(visit.assigned_ids, firstNames)}</span></span>}
                            {visit.lugar && <span className="text-[11px] text-panel-muted bg-white/[0.05] px-2 py-0.5 rounded-md flex items-center gap-1 max-w-full"><MapPin className="h-3 w-3 shrink-0" /> <span className="truncate">{visit.lugar}</span></span>}
                          </div>
                        </div>
                      ))
                    )}
                    {isAdminOrSupervisor && (
                      <button onClick={() => openCreateModal(dateStr)} className="w-full py-2.5 border border-dashed border-panel-line2 hover:border-blue-400/60 rounded-xl text-panel-dim hover:text-blue-400 text-xs font-medium flex items-center justify-center gap-1 transition-colors">
                        <Plus className="h-3 w-3" /> {A.schedule}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {isJumpOpen && (
        <div className="panel-overlay z-[70]" onClick={() => setIsJumpOpen(false)}>
          <div className="panel-modal w-full max-w-sm p-6 sm:p-7" onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-6">
              <CalendarIcon className="h-5 w-5 text-blue-400" />
              <h3 className="text-xl font-display font-bold tracking-[-0.01em] text-brand-cream">{A.jumpTitle}</h3>
            </div>
            <label className="panel-label">{A.pickDay}</label>
            <DatePickerMDY value={jumpDate} onChange={setJumpDate} required />
            <div className="flex gap-3 mt-6">
              <button onClick={() => setIsJumpOpen(false)} className="panel-btn-secondary flex-1 py-3">{t.common.cancel}</button>
              <button onClick={handleJumpToDate} disabled={!jumpDate} className="panel-btn-primary flex-1 py-3">{A.continue}</button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="panel-overlay z-[60]">
          <div className="panel-modal w-full max-w-sm p-7 text-center">
            <div className="w-14 h-14 bg-state-danger/[0.12] rounded-2xl ring-1 ring-state-danger/25 flex items-center justify-center mx-auto mb-4"><AlertTriangle className="h-6 w-6 text-state-danger" /></div>
            <h3 className="text-xl font-display font-bold tracking-[-0.01em] text-brand-cream mb-2">{A.deleteTitle}</h3>
            <p className="text-sm text-panel-muted mb-6">{A.deleteMsg}</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteTarget(null)} className="panel-btn-secondary flex-1 py-3">{t.common.cancel}</button>
              <button onClick={confirmDelete} disabled={isDeleting} className="panel-btn-danger flex-1 py-3">{isDeleting ? t.common.deleting : t.common.yesDelete}</button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="panel-overlay z-50">
          <div className="panel-modal w-full max-w-xl p-6 sm:p-8 relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setIsModalOpen(false)} aria-label={t.common.close} className="panel-icon-btn absolute top-5 right-5"><X className="h-5 w-5" /></button>
            <h2 className="text-2xl font-display font-bold tracking-[-0.02em] text-brand-cream mb-6">{editingVisit ? A.editVisit : A.scheduleVisit}</h2>

            <form onSubmit={handleSave} className="space-y-5">
              <div>
                <label className="panel-label">{A.what}</label>
                <input required type="text" value={titulo} onChange={e => setTitulo(e.target.value)} placeholder={A.whatPlaceholder} className="panel-input" />
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-5">
                <div>
                  <label className="panel-label">{A.date}</label>
                  <DatePickerMDY value={fecha} onChange={setFecha} required />
                </div>
                <div>
                  <label className="panel-label">{A.time}</label>
                  <TimePicker12h value={hora} onChange={setHora} />
                </div>
              </div>
              <div className="relative">
                <label className="panel-label">{A.client}</label>
                <div className="relative">
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
                  <input type="text" value={searchClient} onChange={e => { setSearchClient(e.target.value); setShowClientDrop(true); setClientId(""); }} onFocus={() => setShowClientDrop(true)} onBlur={() => setTimeout(() => setShowClientDrop(false), 200)} placeholder={loadingForm ? A.loading : A.searchClient} className="panel-input pl-10" disabled={loadingForm} />
                </div>
                {showClientDrop && searchClient && !loadingForm && (
                  <div className="absolute z-10 w-full mt-1.5 bg-panel-raised rounded-xl shadow-pop p-1 max-h-44 overflow-y-auto animate-pop-in origin-top">
                    {filteredClients.length === 0 ? <div className="p-3 text-sm text-panel-dim">{A.notFound}</div> : filteredClients.map(c => (
                      <button key={c.id} type="button" onClick={() => { setClientId(c.id); setSearchClient(c.nombre); setShowClientDrop(false); }} className="w-full text-left rounded-lg px-3 py-2 text-sm text-brand-cream/90 hover:bg-white/[0.06]">{c.nombre}</button>
                    ))}
                  </div>
                )}
              </div>
              <div className="relative">
                <label className="panel-label">{A.responsible}</label>
                {assignedIds.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-2">
                    {assignedIds.map(id => {
                      const p = profileById[id];
                      const name = p ? fullName(p) : A.formerUser;
                      return (
                        <span key={id} className="inline-flex items-center gap-1 rounded-lg bg-blue-500/10 pl-2.5 pr-1 py-1 text-[13px] font-medium text-blue-300">
                          {name}
                          <button type="button" onClick={() => setAssignedIds(prev => prev.filter(x => x !== id))} aria-label={A.removeAssignee(name)} className="grid h-5 w-5 place-items-center rounded-md text-blue-300/80 hover:bg-white/[0.08] hover:text-brand-cream">
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      );
                    })}
                  </div>
                )}
                <div className="relative">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
                  <input type="text" value={searchUser} onChange={e => { setSearchUser(e.target.value); setShowUserDrop(true); }} onFocus={() => setShowUserDrop(true)} onBlur={() => setTimeout(() => setShowUserDrop(false), 200)} placeholder={loadingForm ? A.loading : assignedIds.length > 0 ? A.addAnother : A.search} className="panel-input pl-10" disabled={loadingForm} />
                </div>
                {showUserDrop && searchUser && !loadingForm && (
                  <div className="absolute z-10 w-full mt-1.5 bg-panel-raised rounded-xl shadow-pop p-1 max-h-44 overflow-y-auto animate-pop-in origin-top">
                    {filteredUsers.length === 0 ? <div className="p-3 text-sm text-panel-dim">{A.notFound}</div> : filteredUsers.map(p => (
                      <button key={p.id} type="button" onClick={() => { setAssignedIds(prev => [...prev, p.id]); setSearchUser(""); setShowUserDrop(false); }} className="w-full text-left rounded-lg px-3 py-2 text-sm text-brand-cream/90 hover:bg-white/[0.06]">{p.first_name} {p.last_name}</button>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <label className="panel-label">{A.place}</label>
                <input type="text" value={lugar} onChange={e => setLugar(e.target.value)} placeholder={A.placePlaceholder} className="panel-input" />
              </div>
              <div>
                <label className="panel-label">{A.notes}</label>
                <textarea rows={3} value={notas} onChange={e => setNotas(e.target.value)} className="panel-input resize-none" />
              </div>
              <button disabled={isSaving} type="submit" className="panel-btn-primary w-full mt-2 py-3.5">
                {isSaving ? t.common.saving : A.saveVisit}
              </button>
            </form>
          </div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}