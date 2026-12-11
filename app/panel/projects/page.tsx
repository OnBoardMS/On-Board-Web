// app/panel/projects/page.tsx
"use client";

import { useEffect, useState } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import { createClient } from "@/utils/supabase/client";
import { Plus, Calendar, X, CheckCircle, Clock, AlertCircle, User as UserIcon } from "lucide-react";
import Link from "next/link";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const supabase = createClient();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [priority, setPriority] = useState("medium");
  const [assignedTo, setAssignedTo] = useState("");

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    const { data: projectsData } = await supabase
      .from("projects")
      .select(`*, assigned:profiles(first_name, last_name)`)
      .order("created_at", { ascending: false });
    
    const { data: usersData } = await supabase
      .from("profiles")
      .select("id, first_name, last_name")
      .neq("role", "pending");

    if (projectsData) setProjects(projectsData);
    if (usersData) setUsers(usersData);
    setLoading(false);
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    const { error } = await supabase.from("projects").insert({
      title,
      description,
      due_date: dueDate || null,
      priority,
      assigned_to: assignedTo || null,
    });

    if (!error) {
      setIsModalOpen(false);
      setTitle(""); setDescription(""); setDueDate(""); setPriority("medium"); setAssignedTo("");
      fetchData();
    } else {
      alert("Error al crear: " + error.message);
    }
    setLoading(false);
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

  const getStatusText = (status: string) => {
    switch (status) {
      case "pending": return "Pendiente";
      case "in_progress": return "En Proceso";
      case "review": return "En Revisión";
      case "completed": return "Completado";
      default: return status;
    }
  };

  return (
    <>
      <PanelNavbar title="Proyectos y Tareas" />

      <div className="p-8 max-w-7xl mx-auto w-full">
        <div className="flex justify-end mb-6">
          <button onClick={() => setIsModalOpen(true)} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors shadow-lg shadow-blue-600/20">
            <Plus className="h-4 w-4" /> Nuevo Proyecto
          </button>
        </div>

        {/* 👇 SKELETON LOADER PARA PROYECTOS */}
        {loading && projects.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="bg-[#19212f] rounded-2xl p-6 border border-white/5 h-56 flex flex-col justify-between">
                <div>
                  <div className="w-24 h-6 bg-white/5 rounded-full mb-4"></div>
                  <div className="w-3/4 h-6 bg-white/5 rounded-md mb-3"></div>
                  <div className="w-full h-4 bg-white/5 rounded-md mb-2"></div>
                  <div className="w-5/6 h-4 bg-white/5 rounded-md"></div>
                </div>
                <div className="flex flex-col gap-3 mt-4">
                  <div className="w-1/2 h-6 bg-white/5 rounded-full"></div>
                  <div className="w-full h-px bg-white/5"></div>
                  <div className="w-1/3 h-4 bg-white/5 rounded-md"></div>
                </div>
              </div>
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="text-center py-20 bg-[#19212f]/30 rounded-3xl border border-white/5">
            <p className="text-gray-400 mb-4">No hay proyectos creados aún.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {projects.map((project) => (
              <Link href={`/panel/projects/${project.id}`} key={project.id}>
                <div className="bg-[#19212f] rounded-2xl p-6 border border-white/5 shadow-lg flex flex-col group hover:border-blue-500/50 transition-all duration-300 h-full cursor-pointer">
                  
                  <div className="flex justify-between items-start mb-4">
                    <span className={`text-[0.65rem] font-bold uppercase tracking-wider px-3 py-1 rounded-full border ${getStatusColor(project.status)}`}>
                      {getStatusText(project.status)}
                    </span>
                    {project.priority === "high" && <AlertCircle className="h-5 w-5 text-red-400" />}
                    {project.priority === "medium" && <Clock className="h-5 w-5 text-yellow-400" />}
                    {project.priority === "low" && <CheckCircle className="h-5 w-5 text-green-400" />}
                  </div>

                  <h3 className="text-lg font-semibold text-brand-cream mb-2 line-clamp-2">{project.title}</h3>
                  <p className="text-sm text-gray-400 mb-4 line-clamp-2 flex-grow">{project.description || "Sin descripción."}</p>
                  
                  <div className="flex items-center gap-2 mb-4 text-xs text-blue-400 bg-blue-500/10 w-fit px-3 py-1.5 rounded-full">
                    <UserIcon className="h-3 w-3" />
                    {project.assigned ? `${project.assigned.first_name} ${project.assigned.last_name}` : "Sin asignar"}
                  </div>

                  <div className="flex items-center justify-between pt-4 border-t border-white/5 mt-auto">
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <Calendar className="h-4 w-4" />
                      {project.due_date ? new Date(project.due_date).toLocaleDateString() : "Sin fecha"}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[#19212f] w-full max-w-lg rounded-3xl border border-white/10 shadow-2xl p-8 relative">
            <button onClick={() => setIsModalOpen(false)} className="absolute top-6 right-6 text-gray-400 hover:text-white">
              <X className="h-5 w-5" />
            </button>
            <h2 className="text-2xl font-display font-semibold text-brand-cream mb-6">Crear Nuevo Proyecto</h2>

            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1 select-none">Nombre del Proyecto</label>
                <input required type="text" value={title} onChange={e => setTitle(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1 select-none">Descripción</label>
                <textarea rows={3} value={description} onChange={e => setDescription(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 resize-none" />
              </div>

              <div>
                <label className="block text-sm text-gray-400 mb-1 select-none">Asignar a un miembro del equipo</label>
                <select value={assignedTo} onChange={e => setAssignedTo(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500">
                  <option value="">Sin asignar (Admin)</option>
                  {users.map(u => (
                    <option key={u.id} value={u.id}>{u.first_name} {u.last_name}</option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1 select-none">Prioridad</label>
                  <select value={priority} onChange={e => setPriority(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500">
                    <option value="low">Baja</option>
                    <option value="medium">Media</option>
                    <option value="high">Alta</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1 select-none">Fecha de Entrega</label>
                  <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500 [color-scheme:dark]" />
                </div>
              </div>

              <button disabled={loading} type="submit" className="w-full mt-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-4 rounded-xl transition-colors disabled:opacity-50">
                {loading ? "Creando..." : "Crear Proyecto"}
              </button>
            </form>
          </div>
        </div>
      )}
    </>
  );
}