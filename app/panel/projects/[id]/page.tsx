"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import { createClient } from "@/utils/supabase/client";
import { ArrowLeft, Calendar, CheckCircle, Clock, AlertCircle, Save } from "lucide-react";
import Link from "next/link";

export default function ProjectDetailPage() {
  const { id } = useParams();
  const supabase = createClient();

  const [project, setProject] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  
  // Estados editables
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [status, setStatus] = useState("");
  const [priority, setPriority] = useState("");
  const [dueDate, setDueDate] = useState("");

  useEffect(() => {
    const fetchProject = async () => {
      const { data, error } = await supabase
        .from("projects")
        .select("*")
        .eq("id", id)
        .single();

      if (data) {
        setProject(data);
        setTitle(data.title);
        setStatus(data.status);
        setDescription(data.description || "");
        setPriority(data.priority);
        setDueDate(data.due_date || "");
      }
      setLoading(false);
    };

    if (id) fetchProject();
  }, [id, supabase]);

  const handleUpdate = async () => {
    setIsSaving(true);
    const { error } = await supabase
      .from("projects")
      .update({ 
        title, 
        description, 
        status, 
        priority, 
        due_date: dueDate || null 
      })
      .eq("id", id);

    if (!error) {
      setProject({ ...project, title, description, status, priority, due_date: dueDate });
      setTimeout(() => setIsSaving(false), 1000);
    } else {
      alert("Error al guardar: " + error.message);
      setIsSaving(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pending": return "text-yellow-400 bg-yellow-400/10 border-yellow-400/20";
      case "in_progress": return "text-blue-400 bg-blue-400/10 border-blue-400/20";
      case "review": return "text-purple-400 bg-purple-400/10 border-purple-400/20";
      case "completed": return "text-green-400 bg-green-400/10 border-green-400/20";
      default: return "text-gray-400 bg-gray-400/10 border-gray-400/20";
    }
  };

  if (loading) return <div className="h-screen bg-[#070a12] flex items-center justify-center text-brand-cream">Cargando proyecto...</div>;
  if (!project) return <div className="h-screen bg-[#070a12] flex items-center justify-center text-brand-cream">Proyecto no encontrado</div>;

  return (
    <div className="flex h-screen bg-[#070a12] overflow-hidden">
      <div className="hidden md:block"><Sidebar /></div>

      <main className="flex-1 flex flex-col h-full overflow-y-auto">
        
        <header className="h-20 flex items-center justify-between px-8 border-b border-white/5 bg-[#070a12]/80 backdrop-blur-md sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <Link href="/panel/projects" className="text-gray-400 hover:text-white transition-colors">
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <h1 className="text-xl font-display font-semibold text-brand-cream truncate max-w-md">
              {project.title}
            </h1>
          </div>
          <button 
            onClick={handleUpdate}
            disabled={isSaving}
            className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-6 py-2.5 rounded-xl text-sm font-medium transition-colors disabled:opacity-50"
          >
            {isSaving ? "Guardando..." : <><Save className="h-4 w-4" /> Guardar Cambios</>}
          </button>
        </header>

        <div className="p-8 max-w-5xl mx-auto w-full grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          <div className="lg:col-span-2 space-y-6">
            <div className="bg-[#19212f] rounded-3xl p-8 border border-white/5 shadow-lg">
              <h2 className="text-lg font-medium text-brand-cream mb-4">Descripción e Instrucciones</h2>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={8}
                placeholder="Añade los detalles, textos e instrucciones para este proyecto..."
                className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-4 text-sm text-gray-300 focus:outline-none focus:border-blue-500 resize-none leading-relaxed"
              />
            </div>

            <div className="bg-[#19212f] rounded-3xl p-8 border border-white/5 shadow-lg">
              <h2 className="text-lg font-medium text-brand-cream mb-4">Archivos y Recursos</h2>
              <div className="text-center py-10 text-gray-500 text-sm border-2 border-dashed border-white/10 rounded-xl">
                Próximamente: Sube imágenes, PDFs y documentos aquí.
              </div>
            </div>
          </div>

          <div className="space-y-6">
            {/* EDITAR TÍTULO */}
            <div className="bg-[#19212f] rounded-3xl p-6 border border-white/5 shadow-lg">
              <h3 className="text-sm font-medium text-gray-400 mb-2 uppercase tracking-wider">Nombre del Proyecto</h3>
              <input 
                type="text" 
                value={title} 
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-2 text-sm text-brand-cream focus:outline-none focus:border-blue-500"
              />
            </div>

            {/* EDITAR ESTADO */}
            <div className="bg-[#19212f] rounded-3xl p-6 border border-white/5 shadow-lg">
              <h3 className="text-sm font-medium text-gray-400 mb-4 uppercase tracking-wider">Estado del Proyecto</h3>
              <select 
                value={status} 
                onChange={(e) => setStatus(e.target.value)}
                className={`w-full appearance-none border rounded-xl px-4 py-3 text-sm font-medium focus:outline-none cursor-pointer ${getStatusColor(status)}`}
              >
                <option value="pending" className="bg-[#19212f] text-white">Pendiente</option>
                <option value="in_progress" className="bg-[#19212f] text-white">En Proceso</option>
                <option value="review" className="bg-[#19212f] text-white">En Revisión</option>
                <option value="completed" className="bg-[#19212f] text-white">Completado</option>
              </select>
            </div>

            <div className="bg-[#19212f] rounded-3xl p-6 border border-white/5 shadow-lg space-y-5">
              
              {/* EDITAR PRIORIDAD */}
              <div>
                <h3 className="text-sm font-medium text-gray-400 mb-2">Prioridad</h3>
                <select 
                  value={priority} 
                  onChange={(e) => setPriority(e.target.value)}
                  className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-brand-cream focus:outline-none focus:border-blue-500 cursor-pointer"
                >
                  <option value="low">Baja</option>
                  <option value="medium">Media</option>
                  <option value="high">Alta</option>
                </select>
              </div>

              {/* EDITAR FECHA */}
              <div>
                <h3 className="text-sm font-medium text-gray-400 mb-2">Fecha de Entrega</h3>
                <input 
                  type="date" 
                  value={dueDate} 
                  onChange={(e) => setDueDate(e.target.value)}
                  className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-2.5 text-sm text-brand-cream focus:outline-none focus:border-blue-500 [color-scheme:dark]"
                />
              </div>

              <div className="pt-4 border-t border-white/5">
                <h3 className="text-sm font-medium text-gray-400 mb-1">Creado el</h3>
                <p className="text-gray-300 text-sm">
                  {new Date(project.created_at).toLocaleDateString()}
                </p>
              </div>
            </div>

          </div>

        </div>
      </main>
    </div>
  );
}