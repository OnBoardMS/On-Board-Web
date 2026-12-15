// app/panel/projects/page.tsx
"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { ProjectResources } from "@/components/ProjectResources";
import { formatShortMD } from "@/utils/formatDate";
import { DatePickerMDY } from "@/components/DatePickerMDY";
import { 
  Plus, X, Loader2, ArrowLeft, ArrowRight, Calendar, User, Search, 
  Briefcase, Pencil, CheckCircle2, Clock, AlertTriangle 
} from "lucide-react";

type Job = {
  id: string; titulo: string; client_id: string | null; tipo: string;
  assigned_to: string | null; estado: string; prioridad: string;
  due_date: string | null; detalle: string | null; updated_at: string;
  client?: { nombre: string }; assigned?: { first_name: string; last_name: string };
};
type ClientOption = { id: string; nombre: string };
type ProfileOption = { id: string; first_name: string; last_name: string; };

const COLUMNS = ['Por hacer', 'En diseño', 'En revisión', 'Entregado'];

export default function ProjectsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Estado para el spinner al hacer clic en el título
  const [loadingJobId, setLoadingJobId] = useState<string | null>(null);

  const supabase = useMemo(() => createClient(), []);
  const { profile } = useSession();
  
  const isAdminOrCommunity = profile?.role === 'admin' || profile?.role === 'community' || profile?.role === 'supervisor';
  const isDesigner = profile?.role === 'designer';

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [toast, setToast] = useState<{ message: string, type: "success" | "error" } | null>(null);

  const [titulo, setTitulo] = useState("");
  const [clientId, setClientId] = useState("");
  const [tipo, setTipo] = useState("Diseño");
  const [assignedTo, setAssignedTo] = useState("");
  const [estado, setEstado] = useState("Por hacer");
  const [prioridad, setPrioridad] = useState("Normal");
  const [dueDate, setDueDate] = useState("");
  const [detalle, setDetalle] = useState("");

  const [searchClient, setSearchClient] = useState("");
  const [showClientDrop, setShowClientDrop] = useState(false);
  const [searchUser, setSearchUser] = useState("");
  const [showUserDrop, setShowUserDrop] = useState(false);

  const sendNotification = async (userId: string, title: string, message: string, link: string) => {
    if (!userId) return;
    await supabase.from('notifications').insert({ user_id: userId, title, message, link });
  };

  const notifyAdmins = async (title: string, message: string, link: string) => {
    const { data } = await supabase.from('profiles').select('id').in('role', ['admin', 'community', 'supervisor']);
    if (data) {
      const notifs = data.map(admin => ({ user_id: admin.id, title, message, link }));
      await supabase.from('notifications').insert(notifs);
    }
  };

  useEffect(() => {
    fetchData();

    const channel = supabase
      .channel('jobs-changes')
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'jobs' }, (payload) => {
        setJobs(prev => prev.map(j => j.id === payload.new.id ? { ...j, ...payload.new } : j));
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'jobs' }, (payload) => {
        setJobs(prev => prev.filter(j => j.id !== payload.old.id));
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'jobs' }, () => {
        setTimeout(() => fetchData(false), 300); 
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [supabase]);

  const fetchData = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    let query = supabase.from("jobs").select(`*, client:clients(nombre), assigned:profiles(first_name, last_name)`).order("due_date", { ascending: true });
    if (isDesigner && profile?.id) query = query.eq('assigned_to', profile.id);
    
    const { data: jobsData } = await query;
    if (jobsData) {
      let filteredJobs = jobsData as Job[];
      if (isDesigner) {
        const now = new Date().getTime();
        filteredJobs = filteredJobs.filter(job => {
          if (job.estado === 'Entregado') {
            const updatedAt = new Date(job.updated_at).getTime();
            return (now - updatedAt) / (1000 * 60 * 60) < 3;
          }
          return true;
        });
      }
      setJobs(filteredJobs);
    }
    
    if (isAdminOrCommunity) {
      const { data: clientsData } = await supabase.from("clients").select("id, nombre").order("nombre");
      const { data: profilesData } = await supabase.from("profiles").select("id, first_name, last_name").neq("role", "pending").order("first_name");
      if (clientsData) setClients(clientsData);
      if (profilesData) setProfiles(profilesData);
    }
    setLoading(false);
  };

  const updateJobState = async (job: Job, newState: string) => {
    setJobs(prev => prev.map(j => j.id === job.id ? { ...j, estado: newState } : j));
    const { error } = await supabase.from("jobs").update({ estado: newState }).eq("id", job.id);
    
    if (!error) {
      if (newState === 'En revisión' && job.estado !== 'En revisión') {
        notifyAdmins("Proyecto en revisión", `El diseñador terminó "${job.titulo}" y requiere tu aprobación.`, `/panel/projects/${job.id}`);
      } else if (newState === 'Entregado' && job.assigned_to) {
        sendNotification(job.assigned_to, "Proyecto entregado", `Tu proyecto "${job.titulo}" ha sido aprobado y entregado.`, `/panel/projects/${job.id}`);
      } else if (newState === 'En diseño' && job.estado === 'En revisión' && job.assigned_to) {
        sendNotification(job.assigned_to, "Proyecto devuelto", `El proyecto "${job.titulo}" fue devuelto a diseño. Revisa los detalles.`, `/panel/projects/${job.id}`);
      }
    } else {
      setToast({ message: "Error al mover", type: "error" });
      fetchData(false); 
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const payload = { titulo, client_id: clientId || null, tipo, assigned_to: assignedTo || null, estado, prioridad, due_date: dueDate || null, detalle: detalle || null };

    if (editingJob) {
      const oldAssigned = editingJob.assigned_to;
      const oldState = editingJob.estado;
      
      const { error } = await supabase.from("jobs").update(payload).eq("id", editingJob.id);
      if (!error) {
        setToast({ message: "Proyecto actualizado", type: "success" });
        setIsModalOpen(false);
        
        if (assignedTo && assignedTo !== oldAssigned) {
          sendNotification(assignedTo, "Nuevo proyecto asignado", `Se te ha asignado: "${titulo}".`, `/panel/projects/${editingJob.id}`);
        }
        if (estado !== oldState && assignedTo) {
           if (estado === 'Entregado') sendNotification(assignedTo, "Proyecto entregado", `"${titulo}" ha sido aprobado.`, `/panel/projects/${editingJob.id}`);
           if (estado === 'En diseño' && oldState === 'En revisión') sendNotification(assignedTo, "Proyecto devuelto", `"${titulo}" requiere cambios.`, `/panel/projects/${editingJob.id}`);
        }
      } else setToast({ message: "Error al actualizar", type: "error" });
    } else {
      const { data, error } = await supabase.from("jobs").insert([payload]).select().single();
      if (!error && data) {
        setToast({ message: "Proyecto creado", type: "success" });
        setIsModalOpen(false);
        if (assignedTo) sendNotification(assignedTo, "Nuevo proyecto asignado", `Tienes un nuevo trabajo: "${titulo}".`, `/panel/projects/${data.id}`);
      } else setToast({ message: "Error al crear", type: "error" });
    }
    setIsSaving(false);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const { error } = await supabase.from("jobs").delete().eq("id", deleteTarget);
    if (error) setToast({ message: "Error al eliminar", type: "error" });
    else setToast({ message: "Proyecto eliminado", type: "success" });
    setIsDeleting(false);
    setDeleteTarget(null);
  };

  const openCreateModal = (presetStatus = "Por hacer") => {
    setEditingJob(null);
    setTitulo(""); setClientId(""); setSearchClient(""); 
    setTipo("Diseño"); setAssignedTo(""); setSearchUser("");
    setEstado(presetStatus); setPrioridad("Normal"); setDueDate(""); setDetalle("");
    setIsModalOpen(true);
  };

  const openEditModal = (job: Job) => {
    setEditingJob(job);
    setTitulo(job.titulo); setClientId(job.client_id || ""); setSearchClient(job.client?.nombre || "");
    setTipo(job.tipo || "Diseño"); setAssignedTo(job.assigned_to || ""); setSearchUser(job.assigned ? `${job.assigned.first_name} ${job.assigned.last_name}` : "");
    setEstado(job.estado || "Por hacer"); setPrioridad(job.prioridad || "Normal"); setDueDate(job.due_date || ""); setDetalle(job.detalle || "");
    setIsModalOpen(true);
  };

  const filteredClients = clients.filter(c => c.nombre.toLowerCase().includes(searchClient.toLowerCase()));
  const filteredUsers = profiles.filter(p => `${p.first_name} ${p.last_name}`.toLowerCase().includes(searchUser.toLowerCase()));

  return (
    <>
      <PanelNavbar title="Proyectos y Tareas" />
      
      <div className="p-8 max-w-[1400px] mx-auto w-full overflow-x-hidden">
        
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <p className="text-gray-400">{isDesigner ? 'Tus tareas asignadas. Actualiza tu progreso aquí.' : 'Gestiona el flujo de trabajo del equipo.'}</p>
          {isAdminOrCommunity && (
            <button onClick={() => openCreateModal()} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors shadow-lg shadow-blue-600/20">
              <Plus className="h-4 w-4" /> Nuevo Proyecto
            </button>
          )}
        </div>

        {loading && jobs.length === 0 ? (
          <div className="flex justify-center items-center py-32"><Loader2 className="w-10 h-10 text-blue-500 animate-spin" /></div>
        ) : jobs.length === 0 ? (
          <div className="text-center py-20 bg-[#19212f]/30 rounded-3xl border border-white/5">
            <Briefcase className="h-12 w-12 mx-auto text-gray-600 mb-4" />
            <p className="text-brand-cream text-lg font-medium">No hay proyectos</p>
          </div>
        ) : (
          <div className="flex gap-6 overflow-x-auto pb-4 snap-x">
            {COLUMNS.map((col, colIndex) => {
              const colJobs = jobs.filter(j => j.estado === col);
              return (
                <div key={col} className="min-w-[300px] w-[300px] shrink-0 flex flex-col gap-4 snap-start">
                  <div className="flex items-center justify-between px-2">
                    <h3 className="font-semibold text-brand-cream">{col}</h3>
                    <span className="bg-[#19212f] text-gray-400 text-xs py-1 px-2.5 rounded-full border border-white/5">{colJobs.length}</span>
                  </div>

                  <div className="flex flex-col gap-3 min-h-[200px]">
                    {colJobs.map(job => {
                      const isLate = job.due_date && new Date(job.due_date) < new Date() && col !== 'Entregado';
                      return (
                        <div key={job.id} className="bg-[#19212f] p-4 rounded-2xl border border-white/5 hover:border-blue-500/30 transition-all duration-300 ease-in-out group animate-in fade-in slide-in-from-bottom-2">
                          <div className="flex justify-between items-start mb-2 gap-2">
                            
                            {/* 👇 LINK CON ESTADO DE CARGA */}
                            <Link 
                              href={`/panel/projects/${job.id}`} 
                              onClick={() => setLoadingJobId(job.id)}
                              className={`text-left font-medium transition-colors line-clamp-2 flex-1 flex items-center gap-2 ${loadingJobId === job.id ? 'text-gray-500 cursor-wait' : 'text-brand-cream hover:text-blue-400'}`}
                            >
                              {loadingJobId === job.id && <Loader2 className="h-3 w-3 animate-spin text-blue-400 shrink-0" />}
                              {job.titulo}
                            </Link>

                            {isAdminOrCommunity && (
                              <div className="flex items-center gap-1 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                                <button onClick={() => openEditModal(job)} className="p-1.5 text-gray-500 hover:text-blue-400 hover:bg-white/5 rounded-md"><Pencil className="h-3.5 w-3.5" /></button>
                                <button onClick={() => setDeleteTarget(job.id)} className="p-1.5 text-gray-500 hover:text-red-400 hover:bg-white/5 rounded-md"><X className="h-4 w-4" /></button>
                              </div>
                            )}
                          </div>
                          <p className="text-xs text-gray-400 mb-3">{job.client?.nombre || 'Sin cliente'} {job.tipo ? `· ${job.tipo}` : ''}</p>
                          <div className="flex flex-wrap items-center gap-2 mb-4">
                            {job.assigned && <span className="bg-white/5 text-gray-300 text-[10px] px-2 py-1 rounded-md flex items-center gap-1 border border-white/5"><User className="h-3 w-3" /> {job.assigned.first_name}</span>}
                            {job.prioridad === 'Alta' && <span className="bg-red-500/10 text-red-400 text-[10px] px-2 py-1 rounded-md border border-red-500/20">Alta</span>}
                            {job.due_date && (<span className={`text-[10px] px-2 py-1 rounded-md border flex items-center gap-1 ${isLate ? 'bg-red-500/10 text-red-400 border-red-500/20' : 'bg-white/5 text-gray-300 border-white/5'}`}><Calendar className="h-3 w-3" /> {formatShortMD(job.due_date)}</span>)}
                          </div>
                          <div className="pt-3 border-t border-white/5">
                            {isDesigner ? (
                              <div className="w-full">
                                {job.estado === 'Por hacer' && <button onClick={() => updateJobState(job, 'En diseño')} className="w-full py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-lg transition-all">Comenzar a diseñar</button>}
                                {job.estado === 'En diseño' && <button onClick={() => updateJobState(job, 'En revisión')} className="w-full py-2 bg-yellow-600 hover:bg-yellow-500 text-white text-xs font-semibold rounded-lg transition-all">Enviar a revisión</button>}
                                {job.estado === 'En revisión' && <div className="w-full py-2 bg-white/5 text-center text-xs text-gray-400 font-medium rounded-lg border border-white/5 flex items-center justify-center gap-2"><Clock className="h-3 w-3" /> Esperando revisión</div>}
                                {job.estado === 'Entregado' && <div className="w-full py-2 bg-green-500/10 text-center text-xs text-green-400 font-medium rounded-lg border border-green-500/20 flex items-center justify-center gap-2"><CheckCircle2 className="h-3 w-3" /> Entregado</div>}
                              </div>
                            ) : (
                              <div className="flex items-center justify-between">
                                <button onClick={() => updateJobState(job, COLUMNS[colIndex - 1])} disabled={colIndex === 0} className="p-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-gray-400 disabled:opacity-30 transition-all"><ArrowLeft className="h-4 w-4" /></button>
                                <span className="text-[10px] text-gray-500 font-medium uppercase tracking-wider">{col}</span>
                                <button onClick={() => updateJobState(job, COLUMNS[colIndex + 1])} disabled={colIndex === COLUMNS.length - 1} className="p-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-gray-400 disabled:opacity-30 transition-all"><ArrowRight className="h-4 w-4" /></button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                    {isAdminOrCommunity && <button onClick={() => openCreateModal(col)} className="w-full py-3 border-2 border-dashed border-white/5 hover:border-white/20 rounded-2xl text-gray-500 text-sm font-medium flex items-center justify-center gap-2 transition-all"><Plus className="h-4 w-4" /> Agregar aquí</button>}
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
            <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4"><AlertTriangle className="h-8 w-8 text-red-500" /></div>
            <h3 className="text-xl font-bold text-brand-cream mb-2">¿Eliminar proyecto?</h3>
            <p className="text-sm text-gray-400 mb-6">Esta acción no se puede deshacer y se borrará para todo el equipo.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-brand-cream text-sm font-medium rounded-xl transition-colors">Cancelar</button>
              <button onClick={confirmDelete} disabled={isDeleting} className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white text-sm font-medium rounded-xl transition-colors disabled:opacity-50">{isDeleting ? "Eliminando..." : "Sí, eliminar"}</button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#19212f] w-full max-w-2xl rounded-3xl border border-white/10 shadow-2xl p-8 relative max-h-[90vh] overflow-y-auto animate-in zoom-in-95">
            <button onClick={() => setIsModalOpen(false)} className="absolute top-6 right-6 text-gray-400 hover:text-white"><X className="h-5 w-5" /></button>
            <h2 className="text-2xl font-display font-semibold text-brand-cream mb-6">{editingJob ? "Editar Proyecto" : "Nuevo Proyecto"}</h2>
            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm text-gray-400 mb-1">Título del proyecto *</label>
                  <input required type="text" value={titulo} onChange={e => setTitulo(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors" />
                </div>
                <div className="relative">
                  <label className="block text-sm text-gray-400 mb-1">Cliente</label>
                  <div className="relative">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                    <input type="text" value={searchClient} onChange={e => { setSearchClient(e.target.value); setShowClientDrop(true); setClientId(""); }} onFocus={() => setShowClientDrop(true)} onBlur={() => setTimeout(() => setShowClientDrop(false), 200)} placeholder="Buscar cliente..." className="w-full bg-[#070a12] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors" />
                  </div>
                  {showClientDrop && searchClient && (
                    <div className="absolute z-10 w-full mt-1 bg-[#0f1520] border border-white/10 rounded-xl shadow-2xl max-h-48 overflow-y-auto animate-in fade-in slide-in-from-top-1">
                      {filteredClients.length === 0 ? <div className="p-3 text-sm text-gray-500">No encontrado</div> : filteredClients.map(c => (
                        <button key={c.id} type="button" onClick={() => { setClientId(c.id); setSearchClient(c.nombre); setShowClientDrop(false); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-300 hover:bg-white/5 transition-colors">{c.nombre}</button>
                      ))}
                    </div>
                  )}
                </div>
                <div className="relative">
                  <label className="block text-sm text-gray-400 mb-1">Asignado a</label>
                  <div className="relative">
                    <User className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                    <input type="text" value={searchUser} onChange={e => { setSearchUser(e.target.value); setShowUserDrop(true); setAssignedTo(""); }} onFocus={() => setShowUserDrop(true)} onBlur={() => setTimeout(() => setShowUserDrop(false), 200)} placeholder="Buscar diseñador..." className="w-full bg-[#070a12] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors" />
                  </div>
                  {showUserDrop && searchUser && (
                    <div className="absolute z-10 w-full mt-1 bg-[#0f1520] border border-white/10 rounded-xl shadow-2xl max-h-48 overflow-y-auto animate-in fade-in slide-in-from-top-1">
                      {filteredUsers.length === 0 ? <div className="p-3 text-sm text-gray-500">No encontrado</div> : filteredUsers.map(p => (
                        <button key={p.id} type="button" onClick={() => { setAssignedTo(p.id); setSearchUser(`${p.first_name} ${p.last_name}`); setShowUserDrop(false); }} className="w-full text-left px-4 py-2.5 text-sm text-gray-300 hover:bg-white/5 transition-colors">{p.first_name} {p.last_name}</button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Tipo</label>
                  <select value={tipo} onChange={e => setTipo(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors"><option value="Diseño">Diseño</option><option value="Impresión">Impresión</option><option value="Reel / video">Reel / video</option><option value="Fotos">Fotos</option><option value="Otro">Otro</option></select>
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Etapa</label>
                  <select value={estado} onChange={e => setEstado(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors">{COLUMNS.map(c => <option key={c} value={c}>{c}</option>)}</select>
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Prioridad</label>
                  <select value={prioridad} onChange={e => setPrioridad(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors"><option value="Normal">Normal</option><option value="Alta">Alta</option></select>
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Entrega</label>
                  <DatePickerMDY value={dueDate} onChange={setDueDate} />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm text-gray-400 mb-1">Detalle</label>
                  <textarea rows={3} value={detalle} onChange={e => setDetalle(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 transition-colors resize-none" />
                </div>
              </div>
              {/* RECURSOS DE APOYO */}
              <div className="pt-4 border-t border-white/5">
                <ProjectResources 
                  projectId={editingJob?.id || null} 
                  canEdit={isAdminOrCommunity} 
                />
              </div>
              <button disabled={isSaving} type="submit" className="w-full mt-6 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-4 rounded-xl transition-colors disabled:opacity-50">{isSaving ? "Guardando..." : "Guardar Proyecto"}</button>
            </form>
          </div>
        </div>
      )}
      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}