// app/panel/projects/[id]/page.tsx
"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { ProjectChat } from "@/components/ProjectChat";
import { ProjectResources } from "@/components/ProjectResources";
import { formatDateMDY, toNashvilleDateKey, todayNashville } from "@/utils/formatDate";
import { DatePickerMDY } from "@/components/DatePickerMDY";
import { JOB_STAGES } from "@/utils/jobs";
import { 
  ArrowLeft, Loader2, Calendar, User, Clock, CheckCircle2, 
  ChevronRight, Edit3, Shield, Save, X 
} from "lucide-react";

// Mismas etapas que el tablero (y que el CHECK de la BD): una sola lista en utils/jobs.ts
const COLUMNS = JOB_STAGES;

export default function ProjectDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const { user, profile } = useSession();
  
  const isAdminOrCommunity = profile?.role === 'admin' || profile?.role === 'supervisor' || profile?.role === 'developer' || profile?.role === 'community';
  const isDesigner = profile?.role === 'designer' || profile?.role === 'filmmaker';

  const [job, setJob] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [editing, setEditing] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const [titulo, setTitulo] = useState("");
  const [encargadoId, setEncargadoId] = useState("");
  const [prioridad, setPrioridad] = useState("Normal");
  const [dueDate, setDueDate] = useState("");
  const [detalle, setDetalle] = useState("");
  const [profiles, setProfiles] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  const fetchJob = async () => {
    const { data, error } = await supabase
      .from("jobs")
      .select(`
        *,
        client:clients(*),
        assigned:profiles!jobs_assigned_to_fkey(first_name, last_name, email, avatar_url, color),
        encargado:profiles!jobs_encargado_id_fkey(first_name, last_name, email, avatar_url, color)
      `)
      .eq("id", id)
      .single();

    if (error) {
      setToast({ message: "No se pudo cargar el proyecto", type: "error" });
      router.push("/panel/projects");
    } else {
      setJob(data);
      setTitulo(data.titulo);
      setEncargadoId(data.encargado_id || "");
      setPrioridad(data.prioridad || "Normal");
      setDueDate(data.due_date || "");
      setDetalle(data.detalle || "");
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!id) return;
    fetchJob();

    supabase
      .from("profiles")
      .select("id, first_name, last_name, role, color")
      .in("role", ['developer', 'admin', 'supervisor', 'community'])
      .order("first_name")
      .then(({ data }) => { if (data) setProfiles(data); });

    const channel = supabase
      .channel(`job-detail-${id}-${Math.random().toString(36).substring(7)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'jobs', filter: `id=eq.${id}` }, () => fetchJob())
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [id, supabase]);

  const changeStatus = async (newStatus: string) => {
    if (!job) return;
    setIsUpdating(true);
    setJob({ ...job, estado: newStatus });
    const { error } = await supabase.from("jobs").update({ estado: newStatus }).eq("id", id);
    if (error) {
      setToast({ message: "Error al cambiar estado", type: "error" });
      setJob({ ...job });
    } else {
      setToast({ message: "Estado actualizado", type: "success" });
    }
    setIsUpdating(false);
  };

  const handleSave = async () => {
    setSaving(true);
    const { error } = await supabase.from("jobs").update({
      titulo,
      encargado_id: encargadoId || null,
      prioridad,
      due_date: dueDate || null,
      detalle: detalle || null,
    }).eq("id", id);
    if (error) setToast({ message: "Error: " + error.message, type: 'error' });
    else {
      setToast({ message: "Proyecto actualizado", type: 'success' });
      setEditing(false);
      fetchJob();
    }
    setSaving(false);
  };

  if (loading) {
    return <div className="flex h-full w-full items-center justify-center bg-[#070a12]"><Loader2 className="w-10 h-10 text-blue-500 animate-spin" /></div>;
  }

  if (!job) return null;

  const isLate = job.due_date && toNashvilleDateKey(job.due_date) < todayNashville() && job.estado !== 'Entregado';
  const encargadoColor = job.encargado?.color || '#3b82f6';
  const showColor = isAdminOrCommunity && job.encargado;

  // Restricción de etapa: diseñador solo hasta "En revisión" (índice 2)
  const canChangeStatus = (col: string) => {
    if (isAdminOrCommunity) return true;
    if (job.assigned_to !== user?.id) return false;
    const currentIdx = COLUMNS.indexOf(job.estado);
    const targetIdx = COLUMNS.indexOf(col);
    if (targetIdx !== currentIdx + 1) return false;
    if (targetIdx > 2) return false; // No puede pasar de "En revisión"
    return true;
  };

  const isResponsable = isDesigner && job.assigned_to === user?.id;

  return (
    <>
      <PanelNavbar title="Detalle del Proyecto" />
      
      <div className="p-8 max-w-5xl mx-auto w-full">
        
        <button 
          onClick={() => router.push("/panel/projects")}
          className="flex items-center gap-2 text-sm text-gray-400 hover:text-brand-cream transition-colors mb-6"
        >
          <ArrowLeft className="h-4 w-4" /> Volver al tablero
        </button>

        <div 
          className="bg-[#19212f] rounded-3xl border shadow-2xl overflow-hidden"
          style={showColor ? { borderColor: `${encargadoColor}60` } : undefined}
        >
          
          <div className="p-8 border-b border-white/5 relative">
            <div className="flex justify-between items-start gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-2 flex-wrap">
                  <span className="bg-blue-500/10 text-blue-400 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full border border-blue-500/20">
                    {job.tipo}
                  </span>
                  {job.prioridad === 'Alta' && (
                    <span className="bg-red-500/10 text-red-400 text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full border border-red-500/20">
                      Prioridad Alta
                    </span>
                  )}
                </div>
                <h1 className="text-3xl font-display font-bold text-brand-cream">{job.titulo}</h1>
              </div>
              {isAdminOrCommunity && !editing && (
                <button 
                  onClick={() => setEditing(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-sm text-brand-cream"
                >
                  <Edit3 className="h-4 w-4" /> Editar
                </button>
              )}
            </div>
          </div>

          <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
            
            <div className="space-y-6">
              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Descripción</h3>
                {editing ? (
                  <textarea rows={4} value={detalle} onChange={e => setDetalle(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl p-4 text-sm text-brand-cream resize-none" />
                ) : (
                  <div className="bg-[#070a12] rounded-2xl p-5 border border-white/5">
                    <p className="text-sm text-gray-300 whitespace-pre-wrap">{job.detalle || "Sin descripción."}</p>
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Cliente</h3>
                <div className="flex items-center gap-3 bg-white/5 p-4 rounded-2xl border border-white/5">
                  <div className="h-10 w-10 bg-blue-500/20 text-blue-400 rounded-full flex items-center justify-center font-bold">
                    {job.client?.nombre?.charAt(0) || 'C'}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-brand-cream">{job.client?.nombre || "Sin cliente"}</p>
                    <p className="text-xs text-gray-500">{job.client?.contacto || job.client?.telefono || "Sin contacto"}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Responsable</h3>
                <div className="flex items-center gap-3 bg-white/5 p-4 rounded-2xl border border-white/5">
                  {job.assigned ? (
                    <>
                      <div className="h-10 w-10 rounded-full bg-blue-500/10 border border-white/10 flex items-center justify-center text-blue-400 overflow-hidden">
                        {job.assigned.avatar_url ? <img src={job.assigned.avatar_url} className="w-full h-full object-cover" /> : <User className="h-5 w-5" />}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-brand-cream">{job.assigned.first_name} {job.assigned.last_name}</p>
                        <p className="text-xs text-gray-500">{job.assigned.email}</p>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-gray-500">Aún no tiene diseñador asignado.</p>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5" /> Encargado
                </h3>
                {editing ? (
                  <select 
                    value={encargadoId} 
                    onChange={e => setEncargadoId(e.target.value)}
                    className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream"
                  >
                    <option value="">Sin encargado</option>
                    {profiles.map(p => (
                      <option key={p.id} value={p.id}>{p.first_name} {p.last_name}</option>
                    ))}
                  </select>
                ) : job.encargado ? (
                  <div 
                    className="flex items-center gap-3 p-4 rounded-2xl border"
                    style={{ borderColor: `${encargadoColor}50`, backgroundColor: `${encargadoColor}10` }}
                  >
                    <div 
                      className="h-10 w-10 rounded-full flex items-center justify-center text-white font-bold"
                      style={{ backgroundColor: encargadoColor }}
                    >
                      {job.encargado.first_name[0]}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-brand-cream">{job.encargado.first_name} {job.encargado.last_name}</p>
                      <p className="text-xs text-gray-500">Supervisa este proyecto</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">Sin encargado asignado.</p>
                )}
              </div>

              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Entrega</h3>
                {editing ? (
                  <DatePickerMDY value={dueDate} onChange={setDueDate} />
                ) : (
                  <div className={`flex items-center gap-2 p-4 rounded-2xl border ${isLate ? 'bg-red-500/10 border-red-500/20 text-red-400' : 'bg-white/5 border-white/5 text-gray-300'}`}>
                    <Calendar className="h-4 w-4" />
                    <span className="text-sm font-medium">
                      {job.due_date ? formatDateMDY(job.due_date) : "Sin fecha"}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {editing && (
            <div className="p-8 pt-0 flex gap-3">
              <button 
                onClick={() => { setEditing(false); fetchJob(); }}
                className="px-5 py-2.5 bg-white/5 hover:bg-white/10 text-brand-cream rounded-xl text-sm"
              >
                Cancelar
              </button>
              <button 
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-medium disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {saving ? "Guardando..." : "Guardar cambios"}
              </button>
            </div>
          )}

          <div className="p-8 bg-[#0f1520] border-t border-white/5">
            <h3 className="text-sm font-semibold text-gray-400 mb-4">Etapa actual del proyecto</h3>
            <div className="flex flex-wrap items-center gap-2 md:gap-4">
              {COLUMNS.map((col, idx) => {
                const isActive = job.estado === col;
                const isPast = COLUMNS.indexOf(job.estado) > idx;
                const canChange = canChangeStatus(col);
                
                return (
                  <div key={col} className="flex items-center">
                    <button
                      onClick={() => canChange && changeStatus(col)}
                      disabled={!canChange || isUpdating}
                      className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-all ${
                        isActive 
                          ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/20' 
                          : isPast
                            ? 'bg-blue-500/20 text-blue-400'
                            : 'bg-white/5 text-gray-500 hover:bg-white/10'
                      } ${!canChange && 'cursor-not-allowed opacity-50'}`}
                    >
                      {isPast ? <CheckCircle2 className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
                      {col}
                    </button>
                    {idx < COLUMNS.length - 1 && (
                      <ChevronRight className="h-4 w-4 text-gray-600 mx-1 md:mx-2" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recursos, Trabajos realizados y Chat */}
          <div className="p-8 bg-[#0f1520] border-t border-white/5 space-y-6">
            <div>
              <ProjectResources 
                projectId={String(id)} 
                type="support"
                canEdit={isAdminOrCommunity} 
              />
            </div>
            <div>
              <ProjectResources 
                projectId={String(id)} 
                type="work"
                canEdit={isAdminOrCommunity || isResponsable} 
              />
            </div>
            <div>
              <ProjectChat 
                projectId={String(id)} 
                currentUserId={user?.id || ''} 
              />
            </div>
          </div>

        </div>
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}