// components/PushSettings.tsx
// Sección del perfil para activar o desactivar las notificaciones push en ESTE dispositivo.
"use client";

import { useEffect, useMemo, useState } from "react";
import { Bell, BellOff } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { usePanelT } from "@/hooks/usePanelT";
import { getPushStatus, enablePush, disablePush, type PushStatus } from "@/utils/push";

export default function PushSettings({ onToast }: { onToast: (t: { message: string; type: "success" | "error" }) => void }) {
  const supabase = useMemo(() => createClient(), []);
  const { t } = usePanelT();
  const P = t.profile;
  const [status, setStatus] = useState<PushStatus | null>(null);
  const [working, setWorking] = useState(false);

  useEffect(() => {
    getPushStatus().then(setStatus).catch(() => setStatus("unsupported"));
  }, []);

  const toggle = async () => {
    setWorking(true);
    try {
      if (status === "on") {
        setStatus(await disablePush(supabase));
        onToast({ message: P.pushDisabled, type: "success" });
      } else {
        const next = await enablePush(supabase);
        setStatus(next);
        if (next === "on") onToast({ message: P.pushEnabled, type: "success" });
      }
    } catch (e: any) {
      onToast({ message: P.pushError + (e?.message ?? ""), type: "error" });
      setStatus(await getPushStatus().catch(() => "off" as PushStatus));
    } finally {
      setWorking(false);
    }
  };

  const note =
    status === "needs-install" ? P.pushNeedsInstall :
    status === "denied" ? P.pushDenied :
    status === "unsupported" ? P.pushUnsupported :
    status === "not-configured" ? P.pushNotConfigured : null;
  const canToggle = status === "on" || status === "off";

  return (
    <section className="panel-card p-6 md:p-8">
      <h2 className="font-display text-xl font-bold tracking-[-0.01em] text-brand-cream">{P.pushTitle}</h2>
      <p className="mt-1 mb-6 text-sm text-panel-muted max-w-xl">{P.pushHint}</p>

      {status === null ? (
        <div className="h-11 w-64 rounded-xl bg-white/[0.04] animate-pulse" />
      ) : note ? (
        <p className="text-sm text-brand-cream/85 bg-white/[0.04] ring-1 ring-panel-line2 rounded-xl px-4 py-3 max-w-xl">{note}</p>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5">
          <span className={`inline-flex items-center gap-2 text-sm font-medium ${status === "on" ? "text-state-ok" : "text-panel-muted"}`}>
            {status === "on" ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
            {status === "on" ? P.pushOn : P.pushOff}
          </span>
          {canToggle && (
            <button
              type="button"
              onClick={toggle}
              disabled={working}
              className={`${status === "on" ? "panel-btn-secondary" : "panel-btn-primary"} w-full sm:w-auto px-6`}
            >
              {working ? P.pushWorking : status === "on" ? P.pushDisable : P.pushEnable}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
