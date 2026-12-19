// app/panel/dashboard/page.tsx
"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/utils/supabase/client";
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
    <>
      <PanelNavbar title="Resumen General" />

      <div className="px-4 py-8 md:px-10 md:py-10 max-w-6xl mx-auto w-full">
        <p className="text-panel-muted text-[15px] mb-8 max-w-prose">Bienvenido de nuevo, aquí tienes el estado de tus proyectos.</p>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
          <div className="bg-panel-surface rounded-2xl p-6 shadow-card transition-shadow duration-200 hover:shadow-card-hover">
            <h3 className="text-panel-muted text-[13px] font-medium">Tareas Pendientes</h3>
            <p className="mt-3 text-4xl font-display font-bold tracking-[-0.03em] text-brand-cream tabular-nums">0</p>
          </div>
          <div className="bg-panel-surface rounded-2xl p-6 shadow-card transition-shadow duration-200 hover:shadow-card-hover">
            <h3 className="text-panel-muted text-[13px] font-medium">Proyectos Activos</h3>
            <p className="mt-3 text-4xl font-display font-bold tracking-[-0.03em] text-brand-cream tabular-nums">0</p>
          </div>
          <div className="bg-panel-surface rounded-2xl p-6 shadow-card transition-shadow duration-200 hover:shadow-card-hover">
            <h3 className="text-panel-muted text-[13px] font-medium">Mensajes Nuevos</h3>
            <p className="mt-3 text-4xl font-display font-bold tracking-[-0.03em] text-brand-cream tabular-nums">0</p>
          </div>
        </div>
      </div>
    </>
  );
}