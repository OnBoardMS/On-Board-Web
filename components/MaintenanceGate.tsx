// components/MaintenanceGate.tsx
"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/utils/supabase/client";
import { Loader2 } from "lucide-react";
import Image from "next/image";

export default function MaintenanceGate() {
  const supabase = createClient();
  const pathname = usePathname();
  const [loading, setLoading] = useState(true);
  const [maintenance, setMaintenance] = useState(false);
  const [message, setMessage] = useState("");
  const [isDeveloper, setIsDeveloper] = useState(false);

  useEffect(() => {
    let mounted = true;

    const check = async () => {
      const { data: settings } = await supabase
        .from("system_settings")
        .select("*")
        .eq("id", 1)
        .single();

      if (!mounted) return;
      setMaintenance(!!settings?.maintenance_mode);
      setMessage(settings?.maintenance_message || "Estamos en mantenimiento.");

      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .single();
        if (mounted) setIsDeveloper(profile?.role === "developer");
      } else {
        if (mounted) setIsDeveloper(false);
      }

      setLoading(false);
    };

    check();

    const channel = supabase
      .channel("maintenance-rt")
      .on("postgres_changes", { event: "*", schema: "public", table: "system_settings" }, check)
      .subscribe();

    return () => {
      mounted = false;
      supabase.removeChannel(channel);
    };
  }, [supabase, pathname]);

  if (loading) return null;

  if (maintenance && !isDeveloper && pathname !== "/panel/login") {
    return (
      <div className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#070a12] p-6 text-center">
        <div className="relative w-48 h-24 mb-6">
          <Image src="/img/logo-secundario.svg" alt="On Board" fill className="object-contain" />
        </div>
        <h1 className="text-2xl font-bold text-brand-cream mb-3">Mantenimiento en curso</h1>
        <p className="text-gray-400 max-w-md mb-6">{message}</p>
        <Loader2 className="h-8 w-8 text-blue-500 animate-spin" />
        <p className="text-xs text-gray-500 mt-3">Esto se actualizará automáticamente cuando vuelva el servicio.</p>
      </div>
    );
  }

  return null;
}