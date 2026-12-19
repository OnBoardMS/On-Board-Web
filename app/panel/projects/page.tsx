// app/panel/projects/page.tsx
"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { useRealtimeRefetch } from "@/hooks/useRealtimeRefetch";
import {
  JOB_STAGES, sortJobs, listJobs, getJob, listJobFormOptions,
  createJob, updateJob, deleteJob, notifyUser, notifyAdmins,
  type Job, type JobPayload, type ClientOption, type ProfileOption,
} from "@/utils/jobs";
import JobCard from "@/components/projects/JobCard";
import JobFormModal from "@/components/projects/JobFormModal";
import DeleteJobDialog from "@/components/projects/DeleteJobDialog";
import { Plus, Loader2, Briefcase } from "lucide-react";
import { usePanelT } from "@/hooks/usePanelT";

// Solo presentación: color del punto de cada columna, en el orden de JOB_STAGES (del azul oscuro al crema)
const STAGE_COLORS = ["#7d93b5", "#346595", "#5a8dbf", "#edeae1"];

export default function ProjectsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = useMemo(() => createClient(), []);
  const { user, profile } = useSession();
  const { t } = usePanelT();
  const p = t.projects;

  const isAdminOrCommunity = profile?.role === 'admin' || profile?.role === 'community' || profile?.role === 'supervisor' || profile?.role === 'developer';
  const isDesigner = profile?.role === 'designer' || profile?.role === 'filmmaker';

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [presetStatus, setPresetStatus] = useState("Por hacer");
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState<{ message: string, type: "success" | "error" } | null>(null);

  // Evita que la tarjeta "salte" a la columna anterior: si llega una respuesta vieja del servidor
  // (pedida antes de que se guardara el último movimiento, o mientras se está guardando), se descarta.
  const syncVersion = useRef<Record<string, number>>({});
  const pendingMoves = useRef<Record<string, number>>({});
  const bumpVersion = (id: string) => (syncVersion.current[id] = (syncVersion.current[id] ?? 0) + 1);

  // Trae SOLO un proyecto (con encargado, cliente, etc.) y lo inserta/actualiza/quita en la lista
  const syncJob = async (id: string) => {
    const version = bumpVersion(id);
    const data = await getJob(supabase, id);
    if (syncVersion.current[id] !== version || (pendingMoves.current[id] ?? 0) > 0) return;
    const visible = data && !(isDesigner && profile?.id && data.assigned_to !== profile.id);
    setJobs(prev => {
      const rest = prev.filter(j => j.id !== id);
      return visible ? sortJobs([...rest, data]) : rest;
    });
  };

  const fetchData = async (showLoading = true) => {
    if (!user) return;
    if (showLoading) setLoading(true);

    const jobsData = await listJobs(supabase, isDesigner && profile?.id ? profile.id : undefined);
    if (jobsData) setJobs(jobsData);

    if (isAdminOrCommunity) {
      const { clients: c, profiles: p } = await listJobFormOptions(supabase);
      if (c) setClients(c);
      if (p) setProfiles(p);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchData();
  }, [supabase, isDesigner, profile?.id, isAdminOrCommunity, user?.id]);

  // Tiempo real: solo se vuelve a pedir el proyecto que cambió (no toda la lista).
  useRealtimeRefetch("jobs", [{ table: "jobs" }], (change) => {
    if (change.eventType === "DELETE") {
      setJobs(prev => prev.filter(j => j.id !== change.old.id));
    } else if (change.new.id) {
      syncJob(change.new.id);
    }
  }, 0);

  const updateJobState = async (job: Job, newState: string) => {
    bumpVersion(job.id);
    pendingMoves.current[job.id] = (pendingMoves.current[job.id] ?? 0) + 1;
    setJobs(prev => prev.map(j => j.id === job.id ? { ...j, estado: newState } : j));
    const { error } = await updateJob(supabase, job.id, { estado: newState });
    pendingMoves.current[job.id] -= 1;
    if (!error) {
      // Ya guardado: se trae la versión final una sola vez (si hubo otro movimiento encima, ese manda)
      if (pendingMoves.current[job.id] === 0) syncJob(job.id);
      const link = `/panel/projects/${job.id}`;
      if (newState === 'En revisión' && job.estado !== 'En revisión') {
        notifyAdmins(supabase, "Proyecto en revisión", `El diseñador terminó "${job.titulo}" y requiere tu aprobación.`, link);
      } else if (newState === 'Entregado' && job.assigned_to) {
        await notifyUser(supabase, job.assigned_to, "Proyecto entregado", `Tu proyecto "${job.titulo}" ha sido aprobado y entregado.`, link);
      } else if (newState === 'En diseño' && job.estado === 'En revisión' && job.assigned_to) {
        await notifyUser(supabase, job.assigned_to, "Proyecto devuelto", `El proyecto "${job.titulo}" fue devuelto a diseño. Revisa los detalles.`, link);
      }
    } else {
      setToast({ message: p.moveError, type: "error" });
      fetchData(false);
    }
  };

  const handleSave = async (payload: JobPayload) => {
    setIsSaving(true);
    const { titulo, assigned_to: assignedTo, estado } = payload;

    if (editingJob) {
      const oldAssigned = editingJob.assigned_to;
      const oldState = editingJob.estado;
      const link = `/panel/projects/${editingJob.id}`;
      const { error } = await updateJob(supabase, editingJob.id, payload);
      if (!error) {
        setToast({ message: p.updated, type: "success" });
        setIsModalOpen(false);
        syncJob(editingJob.id);
        if (assignedTo && assignedTo !== oldAssigned) {
          await notifyUser(supabase, assignedTo, "Nuevo proyecto asignado", `Se te ha asignado: "${titulo}".`, link);
        }
        if (estado !== oldState && assignedTo) {
          if (estado === 'Entregado') {
            await notifyUser(supabase, assignedTo, "Proyecto entregado", `"${titulo}" ha sido aprobado.`, link);
          }
          if (estado === 'En diseño' && oldState === 'En revisión') {
            await notifyUser(supabase, assignedTo, "Proyecto devuelto", `"${titulo}" requiere cambios.`, link);
          }
        }
      } else setToast({ message: t.common.errorPrefix + error.message, type: "error" });
    } else {
      const { data, error } = await createJob(supabase, payload);
      if (!error && data) {
        setToast({ message: p.created, type: "success" });
        setIsModalOpen(false);
        syncJob(data.id);
        if (assignedTo) {
          await notifyUser(supabase, assignedTo, "Nuevo proyecto asignado", `Tienes un nuevo trabajo: "${titulo}".`, `/panel/projects/${data.id}`);
        }
      } else setToast({ message: t.common.errorPrefix + (error?.message || t.common.unknown), type: "error" });
    }
    setIsSaving(false);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    await deleteJob(supabase, deleteTarget);
    setJobs(prev => prev.filter(j => j.id !== deleteTarget));
    setIsDeleting(false);
    setDeleteTarget(null);
    setToast({ message: p.deleted, type: "success" });
  };

  const openCreateModal = (status = "Por hacer") => {
    setEditingJob(null);
    setPresetStatus(status);
    setIsModalOpen(true);
  };

  const openEditModal = (job: Job) => {
    setEditingJob(job);
    setIsModalOpen(true);
  };

  return (
    <>
      <PanelNavbar title="Proyectos y Tareas" />

      <div className="px-4 pt-8 pb-24 md:px-10 md:py-10 max-w-[1440px] mx-auto w-full overflow-x-hidden">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 mb-8">
          <p className="text-panel-muted text-[15px] max-w-prose">
            {isDesigner ? p.designerIntro : p.teamIntro}
          </p>
          {isAdminOrCommunity && (
            <button onClick={() => openCreateModal()} className="panel-btn-primary">
              <Plus className="h-4 w-4" /> {p.newProject}
            </button>
          )}
        </div>

        {loading && jobs.length === 0 ? (
          <div className="flex justify-center items-center py-32"><Loader2 className="w-7 h-7 text-blue-400 animate-spin" strokeWidth={1.8} /></div>
        ) : jobs.length === 0 ? (
          <div className="panel-card text-center py-20 px-6">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-panel-raised ring-1 ring-panel-line2">
              <Briefcase className="h-6 w-6 text-blue-400" strokeWidth={1.8} />
            </div>
            <p className="text-brand-cream text-lg font-display font-semibold">{p.noProjects}</p>
          </div>
        ) : (
          <div className="flex gap-5 overflow-x-auto -mx-1 px-1 pt-1 pb-6 snap-x scroll-px-1">
            {JOB_STAGES.map((col, colIndex) => {
              const colJobs = jobs.filter(j => j.estado === col);
              return (
                <div key={col} className="w-[300px] shrink-0 xl:w-auto xl:flex-1 xl:min-w-[256px] flex flex-col gap-4 snap-start">
                  <div className="flex items-center gap-2.5 px-1 pb-3 border-b border-panel-line2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: STAGE_COLORS[colIndex] }} />
                    <h3 className="font-display text-[15px] font-semibold text-brand-cream">{t.jobStages[col] ?? col}</h3>
                    <span className="ml-auto min-w-[26px] text-center bg-panel-raised text-brand-cream text-xs font-semibold tabular-nums py-0.5 px-2 rounded-full ring-1 ring-panel-line">{colJobs.length}</span>
                  </div>

                  <div className="flex flex-col gap-4 min-h-[200px]">
                    {colJobs.map(job => (
                      <JobCard
                        key={job.id}
                        job={job}
                        col={col}
                        colIndex={colIndex}
                        isAdminOrCommunity={isAdminOrCommunity}
                        isDesigner={isDesigner}
                        onEdit={() => openEditModal(job)}
                        onDelete={() => setDeleteTarget(job.id)}
                        onMove={(newState) => updateJobState(job, newState)}
                      />
                    ))}
                    {isAdminOrCommunity && (
                      <button onClick={() => openCreateModal(col)} className="w-full py-3 border border-dashed border-panel-line2 hover:border-blue-400/60 hover:text-brand-cream hover:bg-white/[0.02] rounded-2xl text-panel-dim text-sm font-medium flex items-center justify-center gap-2 transition-colors duration-150">
                        <Plus className="h-4 w-4" /> {p.addHere}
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
        <DeleteJobDialog
          isDeleting={isDeleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
        />
      )}

      {isModalOpen && (
        <JobFormModal
          editingJob={editingJob}
          presetStatus={presetStatus}
          clients={clients}
          profiles={profiles}
          isAdminOrCommunity={isAdminOrCommunity}
          currentProfileId={profile?.id}
          isSaving={isSaving}
          onClose={() => setIsModalOpen(false)}
          onSubmit={handleSave}
        />
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
