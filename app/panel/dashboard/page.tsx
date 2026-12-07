"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import Sidebar from "@/components/Sidebar";
import PanelNavbar from "@/components/PanelNavbar";

export default function DashboardPage() {
  const [email, setEmail] = useState<string | null>(null);
  const supabase = createClient();

  useEffect(() => {
    const getUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setEmail(user.email || null);
    };
    getUser();
  }, [supabase]);

  return (
    <div className="flex h-screen bg-[#070a12] overflow-hidden">
      <div className="hidden md:block"><Sidebar /></div>

      <main className="flex-1 flex flex-col h-full overflow-y-auto">
        
        <PanelNavbar title="Resumen General" />

        <div className="p-8 max-w-6xl mx-auto w-full">
          <p className="text-gray-400 mb-8">Bienvenido de nuevo, aquí tienes el estado de tus proyectos.</p>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-[#19212f] p-6 rounded-3xl border border-white/5 shadow-xl">
              <h3 className="text-gray-400 text-sm mb-2">Tareas Pendientes</h3>
              <p className="text-3xl font-semibold text-brand-cream">0</p>
            </div>
            <div className="bg-[#19212f] p-6 rounded-3xl border border-white/5 shadow-xl">
              <h3 className="text-gray-400 text-sm mb-2">Proyectos Activos</h3>
              <p className="text-3xl font-semibold text-brand-cream">0</p>
            </div>
            <div className="bg-[#19212f] p-6 rounded-3xl border border-white/5 shadow-xl">
              <h3 className="text-gray-400 text-sm mb-2">Mensajes Nuevos</h3>
              <p className="text-3xl font-semibold text-brand-cream">0</p>
            </div>
          </div>
        </div>

      </main>
    </div>
  );
}