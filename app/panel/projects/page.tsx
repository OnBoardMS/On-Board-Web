// app/panel/projects/page.tsx
"use client";

import { useEffect, useState, useMemo } from "react";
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

export default function ProjectsPage() {
  const [jobs, setJobs] = useState<Job[]>([]);
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [profiles, setProfiles] = useState<ProfileOption[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = useMemo(() => createClient(), []);
  const { user, profile } = useSession();

  const isAdminOrCommunity = profile?.role === 'admin' || profile?.role === 'community' || profile?.role === 'supervisor' || profile?.role === 'developer';
  const isDesigner = profile?.role === 'designer' || profile?.role === 'filmmaker';

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<Job | null>(null);
  const [presetStatus, setPresetStatus] = useState("Por hacer");
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState<{ message: string, type: "success" | "error" } | null>(null);

  // Trae SOLO un proyecto (con encargado, cliente, etc.) y lo inserta/actualiza/quita en la lista
  const syncJob = async (id: string) => {
    const data = await getJob(supabase, id);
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
    setJobs(prev => prev.map(j => j.id === job.id ? { ...j, estado: newState } : j));
    const { error } = await updateJob(supabase, job.id, { estado: newState });
    if (!error) {
      const link = `/panel/projects/${job.id}`;
      if (newState === 'En revisión' && job.estado !== 'En revisión') {
        notifyAdmins(supabase, "Proyecto en revisión", `El diseñador terminó "${job.titulo}" y requiere tu aprobación.`, link);
      } else if (newState === 'Entregado' && job.assigned_to) {
        await notifyUser(supabase, job.assigned_to, "Proyecto entregado", `Tu proyecto "${job.titulo}" ha sido aprobado y entregado.`, link);
      } else if (newState === 'En diseño' && job.estado === 'En revisión' && job.assigned_to) {
        await notifyUser(supabase, job.assigned_to, "Proyecto devuelto", `El proyecto "${job.titulo}" fue devuelto a diseño. Revisa los detalles.`, link);
      }
    } else {
      setToast({ message: "Error al mover", type: "error" });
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
        setToast({ message: "Proyecto actualizado", type: "success" });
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
      } else setToast({ message: "Error: " + error.message, type: "error" });
    } else {
      const { data, error } = await createJob(supabase, payload);
      if (!error && data) {
        setToast({ message: "Proyecto creado", type: "success" });
        setIsModalOpen(false);
        syncJob(data.id);
        if (assignedTo) {
          await notifyUser(supabase, assignedTo, "Nuevo proyecto asignado", `Tienes un nuevo trabajo: "${titulo}".`, `/panel/projects/${data.id}`);
        }
      } else setToast({ message: "Error: " + (error?.message || 'desconocido'), type: "error" });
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
    setToast({ message: "Proyecto eliminado", type: "success" });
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

      <div className="p-8 max-w-[1400px] mx-auto w-full overflow-x-hidden">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <p className="text-gray-400">
            {isDesigner ? 'Tus tareas asignadas. Actualiza tu progreso aquí.' : 'Gestiona el flujo de trabajo del equipo.'}
          </p>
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
            {JOB_STAGES.map((col, colIndex) => {
              const colJobs = jobs.filter(j => j.estado === col);
              return (
                <div key={col} className="min-w-[300px] w-[300px] shrink-0 flex flex-col gap-4 snap-start">
                  <div className="flex items-center justify-between px-2">
                    <h3 className="font-semibold text-brand-cream">{col}</h3>
                    <span className="bg-[#19212f] text-gray-400 text-xs py-1 px-2.5 rounded-full border border-white/5">{colJobs.length}</span>
                  </div>

                  <div className="flex flex-col gap-3 min-h-[200px]">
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
                      <button onClick={() => openCreateModal(col)} className="w-full py-3 border-2 border-dashed border-white/5 hover:border-white/20 rounded-2xl text-gray-500 text-sm font-medium flex items-center justify-center gap-2 transition-colors">
                        <Plus className="h-4 w-4" /> Agregar aquí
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
