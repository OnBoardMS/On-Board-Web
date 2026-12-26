// app/panel/projects/[id]/page.tsx
"use client";

import PreviewImage from "@/components/PreviewImage";
import { useEffect, useState, useMemo, useRef } from "react";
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
import { usePanelT } from "@/hooks/usePanelT";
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
  const { t } = usePanelT();
  const p = t.projects;
  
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

  // Cambios de etapa en curso: mientras se guardan, no se aplica lo que llega por tiempo real
  // (evita que la etapa "salte" a la anterior y vuelva).
  const pendingStatus = useRef(0);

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
      setToast({ message: p.loadError, type: "error" });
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
      .on('postgres_changes', { event: '*', schema: 'public', table: 'jobs', filter: `id=eq.${id}` }, () => { if (pendingStatus.current === 0) fetchJob(); })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [id, supabase]);

  const changeStatus = async (newStatus: string) => {
    if (!job) return;
    setIsUpdating(true);
    pendingStatus.current += 1;
    setJob({ ...job, estado: newStatus });
    const { error } = await supabase.from("jobs").update({ estado: newStatus }).eq("id", id);
    pendingStatus.current -= 1;
    if (error) {
      setToast({ message: p.statusError, type: "error" });
      setJob({ ...job });
    } else {
      setToast({ message: p.statusUpdated, type: "success" });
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
    if (error) setToast({ message: t.common.errorPrefix + error.message, type: 'error' });
    else {
      setToast({ message: p.updated, type: 'success' });
      setEditing(false);
      fetchJob();
    }
    setSaving(false);
  };

  if (loading) {
    return <div className="flex h-full w-full items-center justify-center bg-panel-bg"><Loader2 className="w-7 h-7 text-blue-400 animate-spin" strokeWidth={1.8} /></div>;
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
      
      <div className="px-4 pt-8 pb-24 md:px-10 md:py-10 max-w-5xl mx-auto w-full">
        
        <button 
          onClick={() => router.push("/panel/projects")}
          className="inline-flex items-center gap-2 text-sm font-medium text-panel-muted hover:text-brand-cream transition-colors mb-6 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/70"
        >
          <ArrowLeft className="h-4 w-4" /> {p.backToBoard}
        </button>

        <div 
          className="bg-panel-surface rounded-[22px] shadow-card overflow-hidden"
          style={showColor ? { boxShadow: `0 0 0 1.5px ${encargadoColor}80, 0 24px 44px -32px rgba(0,0,0,1)` } : undefined}
        >
          
          <div className="p-6 sm:p-8 border-b border-panel-line relative">
            <div className="flex justify-between items-start gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  <span className="bg-blue-400/[0.12] text-blue-400 text-xs font-semibold px-3 py-1 rounded-full ring-1 ring-blue-400/25">
                    {t.jobTypes[job.tipo] ?? job.tipo}
                  </span>
                  {job.prioridad === 'Alta' && (
                    <span className="bg-state-warn/15 text-state-warn text-xs font-semibold px-3 py-1 rounded-full">
                      {p.highPriority}
                    </span>
                  )}
                </div>
                <h1 className="text-3xl sm:text-4xl font-display font-bold tracking-[-0.025em] leading-[1.1] text-brand-cream">{job.titulo}</h1>
              </div>
              {isAdminOrCommunity && !editing && (
                <button 
                  onClick={() => setEditing(true)}
                  className="panel-btn-secondary shrink-0"
                >
                  <Edit3 className="h-4 w-4" /> {p.edit}
                </button>
              )}
            </div>
          </div>

          <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-8">
            
            <div className="space-y-6">
              <div>
                <h3 className="text-[13px] font-semibold text-panel-muted mb-2.5">{p.description}</h3>
                {editing ? (
                  <textarea rows={4} value={detalle} onChange={e => setDetalle(e.target.value)} className="panel-input p-4 resize-none" />
                ) : (
                  <div className="bg-panel-bg/70 rounded-2xl p-5 ring-1 ring-panel-line">
                    <p className="text-[14.5px] leading-relaxed text-brand-cream/85 whitespace-pre-wrap">{job.detalle || p.noDescription}</p>
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-[13px] font-semibold text-panel-muted mb-2.5">{p.client}</h3>
                <div className="flex items-center gap-3 bg-panel-raised/70 p-4 rounded-2xl ring-1 ring-panel-line">
                  <div className="h-10 w-10 bg-blue-400/15 text-blue-400 rounded-full flex items-center justify-center font-display font-bold">
                    {job.client?.nombre?.charAt(0) || 'C'}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-brand-cream">{job.client?.nombre || t.common.noClient}</p>
                    <p className="text-xs text-panel-muted mt-0.5">{job.client?.contacto || job.client?.telefono || p.noContact}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div>
                <h3 className="text-[13px] font-semibold text-panel-muted mb-2.5">{p.responsible}</h3>
                <div className="flex items-center gap-3 bg-panel-raised/70 p-4 rounded-2xl ring-1 ring-panel-line">
                  {job.assigned ? (
                    <>
                      <div className="h-10 w-10 rounded-full bg-blue-500 ring-2 ring-panel-line2 flex items-center justify-center text-white overflow-hidden">
                        {job.assigned.avatar_url ? <PreviewImage src={job.assigned.avatar_url} className="w-full h-full object-cover" /> : <User className="h-5 w-5" />}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-brand-cream">{job.assigned.first_name} {job.assigned.last_name}</p>
                        <p className="text-xs text-panel-muted mt-0.5">{job.assigned.email}</p>
                      </div>
                    </>
                  ) : (
                    <p className="text-sm text-panel-dim">{p.noDesigner}</p>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-[13px] font-semibold text-panel-muted mb-2.5 flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5" /> {p.supervisor}
                </h3>
                {editing ? (
                  <select 
                    value={encargadoId} 
                    onChange={e => setEncargadoId(e.target.value)}
                    className="panel-input"
                  >
                    <option value="">{p.noSupervisorOption}</option>
                    {profiles.map(p => (
                      <option key={p.id} value={p.id}>{p.first_name} {p.last_name}</option>
                    ))}
                  </select>
                ) : job.encargado ? (
                  <div 
                    className="flex items-center gap-3 p-4 rounded-2xl"
                    style={{ boxShadow: `inset 0 0 0 1px ${encargadoColor}55`, backgroundColor: `${encargadoColor}14` }}
                  >
                    <div 
                      className="h-10 w-10 rounded-full flex items-center justify-center text-white font-display font-bold ring-2 ring-panel-line2"
                      style={{ backgroundColor: encargadoColor }}
                    >
                      {job.encargado.first_name[0]}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-brand-cream">{job.encargado.first_name} {job.encargado.last_name}</p>
                      <p className="text-xs text-panel-muted mt-0.5">{p.supervises}</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-panel-dim">{p.noSupervisor}</p>
                )}
              </div>

              <div>
                <h3 className="text-[13px] font-semibold text-panel-muted mb-2.5">{p.delivery}</h3>
                {editing ? (
                  <DatePickerMDY value={dueDate} onChange={setDueDate} />
                ) : (
                  <div className={`flex items-center gap-2 p-4 rounded-2xl ring-1 ${isLate ? 'bg-state-danger/10 ring-state-danger/25 text-state-danger' : 'bg-panel-raised/70 ring-panel-line text-brand-cream'}`}>
                    <Calendar className="h-4 w-4" />
                    <span className="text-sm font-semibold tabular-nums">
                      {job.due_date ? formatDateMDY(job.due_date) : t.common.noDate}
                    </span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {editing && (
            <div className="px-6 sm:px-8 pb-8 flex gap-3">
              <button 
                onClick={() => { setEditing(false); fetchJob(); }}
                className="panel-btn-secondary"
              >
                {t.common.cancel}
              </button>
              <button 
                onClick={handleSave}
                disabled={saving}
                className="panel-btn-primary"
              >
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {saving ? t.common.saving : p.saveChangesLower}
              </button>
            </div>
          )}

          <div className="p-6 sm:p-8 bg-panel-bg/40 border-t border-panel-line">
            <h3 className="font-display text-[15px] font-semibold text-brand-cream mb-4">{p.currentStage}</h3>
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
                      className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-[background-color,box-shadow,color] duration-150 ${
                        isActive 
                          ? 'bg-blue-500 text-white shadow-cta' 
                          : isPast
                            ? 'bg-blue-400/[0.12] text-blue-400 ring-1 ring-blue-400/25'
                            : 'bg-white/[0.04] text-panel-muted ring-1 ring-panel-line hover:bg-white/[0.08] hover:text-brand-cream'
                      } ${!canChange && 'cursor-not-allowed opacity-50'}`}
                    >
                      {isPast ? <CheckCircle2 className="h-4 w-4" /> : <Clock className="h-4 w-4" />}
                      {t.jobStages[col] ?? col}
                    </button>
                    {idx < COLUMNS.length - 1 && (
                      <ChevronRight className="h-4 w-4 text-panel-dim mx-1 md:mx-2" />
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recursos, Trabajos realizados y Chat */}
          <div className="p-6 sm:p-8 border-t border-panel-line space-y-8">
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