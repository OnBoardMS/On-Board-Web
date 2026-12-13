// app/panel/projects/[id]/page.tsx
"use client";

import { useEffect, useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { ArrowLeft, Loader2, Calendar, User, Briefcase, Clock, CheckCircle2, ChevronRight, Edit3 } from "lucide-react";

const COLUMNS = ['Por hacer', 'En diseño', 'En revisión', 'Entregado'];

export default function ProjectDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const { profile } = useSession();
  
  const isAdminOrCommunity = profile?.role === 'admin' || profile?.role === 'community';

  const [job, setJob] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isUpdating, setIsUpdating] = useState(false);
  const [toast, setToast] = useState<{ message: string, type: "success" | "error" } | null>(null);

  useEffect(() => {
    if (!id) return;
    
    const fetchJob = async () => {
      const { data, error } = await supabase
        .from("jobs")
        .select(`*, client:clients(*), assigned:profiles(first_name, last_name, email, avatar_url)`)
        .eq("id", id)
        .single();

      if (error) {
        setToast({ message: "No se pudo cargar el proyecto", type: "error" });
        router.push("/panel/projects");
      } else {
        setJob(data);
      }
      setLoading(false);
    };

    fetchJob();

    // Suscripción a cambios en tiempo real para este proyecto
    const channel = supabase
      .channel(`job-detail-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'jobs', filter: `id=eq.${id}` }, () => {
        fetchJob();
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [id, supabase, router]);

  const changeStatus = async (newStatus: string) => {
    if (!job || !isAdminOrCommunity && job.assigned_to !== profile?.id) return;
    
    setIsUpdating(true);
    setJob({ ...job, estado: newStatus }); // Optimistic UI

    const { error } = await supabase.from("jobs").update({ estado: newStatus }).eq("id", id);
    
    if (error) {
      setToast({ message: "Error al cambiar el estado", type: "error" });
      setJob({ ...job }); // Revert
    } else {
      setToast({ message: "Estado actualizado", type: "success" });
    }
    setIsUpdating(false);
  };

  if (loading) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#070a12]">
        <Loader2 className="w-10 h-10 text-blue-500 animate-spin" />
      </div>
    );
  }

  if (!job) return null;

  const isLate = job.due_date && new Date(job.due_date) < new Date() && job.estado !== 'Entregado';

  return (
    <>
      <PanelNavbar title="Detalle del Proyecto" />
      
      <div className="p-8 max-w-4xl mx-auto w-full">
        
        {/* BOTÓN VOLVER */}
        <button 
          onClick={() => router.push("/panel/projects")}
          className="flex items-center gap-2 text-sm text-gray-400 hover:text-brand-cream transition-colors mb-6"
        >
          <ArrowLeft className="h-4 w-4" /> Volver al tablero
        </button>

        {/* TARJETA PRINCIPAL */}
        <div className="bg-[#19212f] rounded-3xl border border-white/5 shadow-2xl overflow-hidden">
          
          {/* Header del Proyecto */}
          <div className="p-8 border-b border-white/5 relative">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <div className="flex items-center gap-3 mb-2">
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
            </div>
          </div>

          {/* Información General */}
          <div className="p-8 grid grid-cols-1 md:grid-cols-2 gap-8">
            
            {/* Columna Izquierda */}
            <div className="space-y-6">
              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Descripción</h3>
                <div className="bg-[#070a12] rounded-2xl p-5 border border-white/5">
                  <p className="text-sm text-gray-300 whitespace-pre-wrap">
                    {job.detalle || "No hay una descripción detallada para este proyecto."}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Cliente</h3>
                <div className="flex items-center gap-3 bg-white/5 p-4 rounded-2xl border border-white/5">
                  <div className="h-10 w-10 bg-blue-500/20 text-blue-400 rounded-full flex items-center justify-center font-bold">
                    {job.client?.nombre?.charAt(0) || 'C'}
                  </div>
                  <div>
                    <p className="text-sm font-medium text-brand-cream">{job.client?.nombre || "Sin cliente asignado"}</p>
                    <p className="text-xs text-gray-500">{job.client?.contacto || job.client?.telefono || "Sin contacto"}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Columna Derecha */}
            <div className="space-y-6">
              <div>
                <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Responsable</h3>
                <div className="flex items-center gap-3 bg-white/5 p-4 rounded-2xl border border-white/5">
                  {job.assigned ? (
                    <>
                      <div className="h-10 w-10 rounded-full bg-blue-500/10 border border-white/10 flex items-center justify-center text-blue-400 overflow-hidden">
                        {job.assigned.avatar_url ? (
                          <img src={job.assigned.avatar_url} className="w-full h-full object-cover" />
                        ) : (
                          <User className="h-5 w-5" />
                        )}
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

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">Entrega</h3>
                  <div className={`flex items-center gap-2 p-4 rounded-2xl border ${isLate ? 'bg-red-500/10 border-red-500/20 text-red-400' : 'bg-white/5 border-white/5 text-gray-300'}`}>
                    <Calendar className="h-4 w-4" />
                    <span className="text-sm font-medium">
                      {job.due_date ? new Date(job.due_date).toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' }) : "Sin fecha"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* BARRA DE ESTADOS (Kanban Status) */}
          <div className="p-8 bg-[#0f1520] border-t border-white/5">
            <h3 className="text-sm font-semibold text-gray-400 mb-4">Etapa actual del proyecto</h3>
            <div className="flex flex-wrap items-center gap-2 md:gap-4">
              {COLUMNS.map((col, idx) => {
                const isActive = job.estado === col;
                const isPast = COLUMNS.indexOf(job.estado) > idx;
                const canChange = isAdminOrCommunity || job.assigned_to === profile?.id;
                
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

        </div>
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}