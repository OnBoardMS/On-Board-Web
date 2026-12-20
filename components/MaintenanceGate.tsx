// components/MaintenanceGate.tsx
// Solo se monta dentro del panel (equipo logueado). Los visitantes de la web pública
// ya son filtrados por el middleware, sin websockets ni consultas.
"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import MaintenanceScreen from "@/components/MaintenanceScreen";
import { uid } from "@/utils/uid";

type State = { on: boolean; message: string };
const DEFAULT_MSG = "Estamos en mantenimiento.";

export default function MaintenanceGate() {
  const supabase = useMemo(() => createClient(), []);
  const pathname = usePathname();
  const { profile, loading: sessionLoading } = useSession();
  const [state, setState] = useState<State | null>(null);

  useEffect(() => {
    let mounted = true;

    supabase
      .from("system_settings")
      .select("maintenance_mode, maintenance_message")
      .eq("id", 1)
      .single()
      .then(({ data }) => {
        if (!mounted) return;
        setState({ on: !!data?.maintenance_mode, message: data?.maintenance_message || DEFAULT_MSG });
      });

    // El evento ya trae el valor nuevo: no hace falta volver a consultar
    const channel = supabase
      .channel(`maintenance-rt-${uid()}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "system_settings" }, (payload) => {
        const row = payload.new as any;
        setState({ on: !!row.maintenance_mode, message: row.maintenance_message || DEFAULT_MSG });
      })
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  if (sessionLoading || !state) return null;

  if (state.on && profile?.role !== "developer" && pathname !== "/panel/login") {
    return <MaintenanceScreen message={state.message} />;
  }
  return null;
}