// components/PushRegistrar.tsx
// Al entrar al panel: registra el service worker y, si este dispositivo ya tenía las
// notificaciones activas, mantiene guardado su buzón en Supabase. No pide permisos.
"use client";

import { useEffect, useMemo } from "react";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { refreshPushSubscription } from "@/utils/push";

export default function PushRegistrar() {
  const { user } = useSession();
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    if (!user?.id) return;
    refreshPushSubscription(supabase);

    // El navegador renovó el buzón por su cuenta: volver a guardarlo
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type === "PUSH_SUBSCRIPTION_CHANGED") refreshPushSubscription(supabase);
    };
    navigator.serviceWorker?.addEventListener("message", onMessage);
    return () => navigator.serviceWorker?.removeEventListener("message", onMessage);
  }, [user?.id, supabase]);

  return null;
}
