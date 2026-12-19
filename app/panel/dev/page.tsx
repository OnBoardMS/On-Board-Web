// app/panel/dev/page.tsx
"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import ConfirmDialog from "@/components/ConfirmDialog";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { formatDateTimeMDY } from "@/utils/formatDate";
import {
  Terminal, Activity, Wrench, Megaphone, BarChart3, Loader2,
  RefreshCw, AlertTriangle, Trash2, Cpu, HardDrive,
  MemoryStick, Send, Info, MapPin
} from "lucide-react";
import PanelSelect from "@/components/PanelSelect";

type DevLog = {
  id: string; level: string; message: string; stack: string | null;
  pathname: string | null; user_id: string | null; user_agent: string | null;
  created_at: string;
};

type SystemSettings = {
  id: number; maintenance_mode: boolean; maintenance_message: string;
};

type VersionInfo = { next: string; react: string; supabase: string; node: string };

const ROLES = [
  { value: "all", label: "Todos los usuarios" },
  { value: "developer", label: "Desarrolladores" },
  { value: "admin", label: "Administradores" },
  { value: "supervisor", label: "Supervisores" },
  { value: "community", label: "Community Managers" },
  { value: "filmmaker", label: "Filmmakers" },
  { value: "designer", label: "Diseñadores" },
];

export default function DevConsolePage() {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const { profile, loading: sessionLoading } = useSession();

  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [isClearing, setIsClearing] = useState(false);

  const [logs, setLogs] = useState<DevLog[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(true);

  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [maintMsg, setMaintMsg] = useState("");
  const [savingMaint, setSavingMaint] = useState(false);

  const [version, setVersion] = useState<VersionInfo | null>(null);
  const [perf, setPerf] = useState<any>({});
  const [libStats, setLibStats] = useState<{ count: number; totalSize: number }>({ count: 0, totalSize: 0 });
  const [storageEstimate, setStorageEstimate] = useState<{ usage?: number; quota?: number } | null>(null);

  const [bcRole, setBcRole] = useState("all");
  const [bcTitle, setBcTitle] = useState("");
  const [bcMessage, setBcMessage] = useState("");
  const [bcLink, setBcLink] = useState("");
  const [sendingBc, setSendingBc] = useState(false);

  const [pageUsage, setPageUsage] = useState<{ pathname: string; count: number }[]>([]);
  const [loadingUsage, setLoadingUsage] = useState(true);

  useEffect(() => {
    if (!sessionLoading && profile && profile.role !== "developer") {
      router.push("/panel/dashboard");
    }
  }, [profile, sessionLoading, router]);

  useEffect(() => {
    if (!profile || profile.role !== "developer") return;

    supabase.from("dev_logs").select("*").order("created_at", { ascending: false }).limit(100)
      .then(({ data }) => { if (data) setLogs(data as DevLog[]); setLoadingLogs(false); });

    supabase.from("system_settings").select("*").eq("id", 1).single()
      .then(({ data }) => { if (data) { setSettings(data as SystemSettings); setMaintMsg(data.maintenance_message); } });

    fetch("/api/dev/version").then(r => r.json()).then(setVersion).catch(() => {});

    supabase.from("library_files").select("size")
      .then(({ data }) => {
        if (data) {
          const total = data.reduce((acc: number, f: any) => acc + (f.size || 0), 0);
          setLibStats({ count: data.length, totalSize: total });
        }
      });

    if (typeof navigator !== "undefined") {
      const nav: any = navigator;
      setPerf({
        deviceMemory: nav.deviceMemory,
        cores: nav.hardwareConcurrency,
        connection: nav.connection?.effectiveType,
        ua: nav.userAgent,
      });
      if ((performance as any).memory) {
        setPerf((prev: any) => ({ ...prev, memory: (performance as any).memory }));
      }
      if (nav.storage?.estimate) {
        nav.storage.estimate().then((e: any) => setStorageEstimate(e));
      }
    }

    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    supabase.from("page_views").select("pathname").gte("created_at", since).limit(2000)
      .then(({ data }) => {
        if (data) {
          const map: Record<string, number> = {};
          data.forEach((r: any) => { map[r.pathname] = (map[r.pathname] || 0) + 1; });
          const arr = Object.entries(map).map(([pathname, count]) => ({ pathname, count }));
          arr.sort((a, b) => b.count - a.count);
          setPageUsage(arr);
        }
        setLoadingUsage(false);
      });

  }, [profile, supabase]);

  useEffect(() => {
    if (!profile || profile.role !== "developer") return;
    const ch = supabase.channel("dev-logs-rt")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "dev_logs" }, () => {
        supabase.from("dev_logs").select("*").order("created_at", { ascending: false }).limit(100)
          .then(({ data }) => { if (data) setLogs(data as DevLog[]); });
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [profile, supabase]);

  const toggleMaintenance = async () => {
    if (!settings) return;
    setSavingMaint(true);
    const newMode = !settings.maintenance_mode;
    const { error } = await supabase.from("system_settings").update({
      maintenance_mode: newMode,
      maintenance_message: maintMsg,
      updated_at: new Date().toISOString(),
      updated_by: profile?.id,
    }).eq("id", 1);

    if (!error) {
      setSettings({ ...settings, maintenance_mode: newMode, maintenance_message: maintMsg });
      setToast({ message: newMode ? "Modo mantenimiento activado" : "Modo mantenimiento desactivado", type: "success" });
    } else {
      setToast({ message: "Error: " + error.message, type: "error" });
    }
    setSavingMaint(false);
  };

  const sendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bcTitle.trim() || !bcMessage.trim()) return;
    setSendingBc(true);

    let query = supabase.from("profiles").select("id");
    if (bcRole !== "all") query = query.eq("role", bcRole);
    const { data: users } = await query;

    if (users && users.length > 0) {
      const notifs = users.map(u => ({
        user_id: u.id,
        title: bcTitle,
        message: bcMessage,
        link: bcLink || null,
      }));
      const { error } = await supabase.from("notifications").insert(notifs);
      if (error) setToast({ message: "Error: " + error.message, type: "error" });
      else {
        setToast({ message: `Notificación enviada a ${users.length} usuario(s)`, type: "success" });
        setBcTitle(""); setBcMessage(""); setBcLink("");
      }
    } else {
      setToast({ message: "No se encontraron usuarios con ese rol", type: "error" });
    }
    setSendingBc(false);
  };

  const clearLogs = async () => {
    setIsClearing(true);
    // .select() devuelve las filas borradas: si la policy no deja borrar no hay error, solo 0 filas
    const { data, error } = await supabase.from("dev_logs").delete().neq("id", "00000000-0000-0000-0000-000000000000").select("id");
    setIsClearing(false);
    setConfirmClear(false);
    if (error) { setToast({ message: "Error al limpiar los logs: " + error.message, type: "error" }); return; }
    if (!data || data.length === 0) {
      setToast({ message: "No se borró ningún log: falta el permiso de borrar en la base de datos (sql/t7_paso10_dev_logs_borrar_developer.sql).", type: "error" });
      return;
    }
    // Recargar desde la base: muestra lo que realmente quedó
    const { data: rest } = await supabase.from("dev_logs").select("*").order("created_at", { ascending: false }).limit(100);
    setLogs((rest as DevLog[]) || []);
    setToast({ message: `Logs limpiados (${data.length})`, type: "success" });
  };

  if (sessionLoading || !profile || profile.role !== "developer") {
    return <div className="px-4 py-8 md:px-10 md:py-10 text-sm text-panel-muted">Verificando permisos...</div>;
  }

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + " MB";
    return (bytes / 1024 / 1024 / 1024).toFixed(2) + " GB";
  };

  const totalViews = pageUsage.reduce((acc, p) => acc + p.count, 0);
  const errorCount = logs.filter(l => l.level === "error").length;
  const maintOn = !!settings?.maintenance_mode;

  const stats = [
    { label: "Errores recientes", value: loadingLogs ? "—" : String(errorCount), icon: AlertTriangle, tone: errorCount > 0 ? "text-state-danger" : "text-state-ok", href: "#consola-logs" },
    { label: "Mantenimiento", value: settings ? (maintOn ? "Activo" : "Normal") : "—", icon: Wrench, tone: maintOn ? "text-state-danger" : "text-state-ok", href: "#consola-mantenimiento" },
    { label: "Visitas (30 días)", value: loadingUsage ? "—" : String(totalViews), icon: BarChart3, tone: "text-blue-400", href: "#consola-uso" },
    { label: "Biblioteca", value: formatBytes(libStats.totalSize), icon: HardDrive, tone: "text-blue-400", href: "#consola-sistema", sub: `${libStats.count} archivo(s)` },
  ];

  const statRow = (label: string, value: React.ReactNode, mono = false) => (
    <li className="flex items-center justify-between gap-4 py-2 border-b border-panel-line last:border-0">
      <span className="text-[13px] text-panel-muted">{label}</span>
      <span className={`text-[13px] font-semibold text-brand-cream text-right tabular-nums ${mono ? 'font-mono font-medium' : ''}`}>{value}</span>
    </li>
  );

  const sectionTitle = (Icon: React.ElementType, text: string) => (
    <h3 className="flex items-center gap-2 font-display text-[17px] font-bold tracking-[-0.01em] text-brand-cream">
      <Icon className="h-4 w-4 text-blue-400" /> {text}
    </h3>
  );

  const groupTitle = (Icon: React.ElementType, text: string) => (
    <p className="mt-5 first:mt-0 mb-1 flex items-center gap-2 text-[12px] font-semibold text-panel-dim">
      <Icon className="h-3.5 w-3.5" /> {text}
    </p>
  );

  return (
    <>
      <PanelNavbar title="Consola" />
      <div className="px-4 pt-8 pb-24 md:px-10 md:py-10 max-w-[1280px] mx-auto w-full">
        <div className="mb-8">
          <h2 className="font-display text-[28px] sm:text-[32px] font-bold tracking-[-0.025em] text-brand-cream">Consola</h2>
          <p className="mt-1 text-sm text-panel-muted">Solo accesible para el rol Desarrollador.</p>
        </div>

        {/* Cifras */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {stats.map(s => (
            <a key={s.label} href={s.href}
              className="group bg-panel-surface rounded-2xl p-4 sm:p-5 shadow-card transition-[box-shadow,transform] duration-200 ease-out hover:shadow-card-hover hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-panel-muted">{s.label}</span>
                <s.icon className={`h-4 w-4 ${s.tone}`} />
              </div>
              <p className="mt-3 font-display text-[28px] sm:text-[34px] leading-none font-bold tracking-[-0.03em] text-brand-cream tabular-nums">{s.value}</p>
              {s.sub && <p className="mt-1.5 text-[12px] text-panel-dim tabular-nums">{s.sub}</p>}
            </a>
          ))}
        </div>

        <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-5">
          {/* Logs */}
          <section id="consola-logs" className="lg:col-span-2 panel-card scroll-mt-6 flex flex-col">
            <header className="flex items-center justify-between gap-3 px-5 sm:px-6 pt-5 pb-4 border-b border-panel-line">
              {sectionTitle(Terminal, "Últimos 100 errores")}
              <div className="flex gap-1.5">
                <button onClick={() => supabase.from("dev_logs").select("*").order("created_at", { ascending: false }).limit(100).then(({ data }) => data && setLogs(data as DevLog[]))} aria-label="Actualizar logs" title="Actualizar" className="panel-icon-btn h-9 w-9"><RefreshCw className="h-4 w-4" /></button>
                <button onClick={() => setConfirmClear(true)} disabled={logs.length === 0} aria-label="Borrar todos los logs" title="Borrar todos" className="panel-icon-btn h-9 w-9 hover:bg-state-danger/15 hover:text-state-danger disabled:opacity-30 disabled:pointer-events-none"><Trash2 className="h-4 w-4" /></button>
              </div>
            </header>
            {loadingLogs ? (
              <div className="p-5 sm:p-6 space-y-2">{[1, 2, 3].map(i => <div key={i} className="h-20 rounded-xl bg-white/[0.03] animate-pulse" />)}</div>
            ) : logs.length === 0 ? (
              <div className="flex flex-1 flex-col items-center justify-center py-16 text-center">
                <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-state-ok/15 text-state-ok"><Terminal className="h-6 w-6" /></span>
                <p className="text-sm text-panel-muted">No hay errores registrados.</p>
              </div>
            ) : (
              <div className="p-4 sm:p-5 space-y-2 max-h-[640px] overflow-y-auto">
                {logs.map(log => (
                  <div key={log.id} className="rounded-xl bg-panel-bg p-4 ring-1 ring-panel-line">
                    <div className="flex items-center justify-between gap-3 mb-2">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        log.level === "error" ? "bg-state-danger/15 text-state-danger" : "bg-state-warn/15 text-state-warn"
                      }`}><AlertTriangle className="h-3 w-3" /> {log.level}</span>
                      <span className="text-xs text-panel-dim tabular-nums whitespace-nowrap">{formatDateTimeMDY(log.created_at)}</span>
                    </div>
                    <p className="text-sm text-brand-cream [overflow-wrap:anywhere]">{log.message}</p>
                    {log.pathname && <p className="mt-1.5 flex items-center gap-1.5 text-xs text-panel-muted font-mono"><MapPin className="h-3 w-3 shrink-0" /> {log.pathname}</p>}
                    {log.stack && <pre className="mt-2.5 rounded-lg bg-black/25 p-2.5 text-[11px] leading-relaxed text-panel-dim overflow-x-auto whitespace-pre-wrap [overflow-wrap:anywhere]">{log.stack.slice(0, 400)}</pre>}
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Columna derecha */}
          <div className="flex flex-col gap-4 md:gap-5">
            <section id="consola-mantenimiento" className="panel-card p-5 sm:p-6 scroll-mt-6">
              <header className="flex items-center justify-between gap-3">
                {sectionTitle(Wrench, "Mantenimiento")}
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${maintOn ? "bg-state-danger/15 text-state-danger" : "bg-state-ok/15 text-state-ok"}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${maintOn ? "bg-state-danger animate-pulse" : "bg-state-ok"}`} />
                  {maintOn ? "ACTIVO" : "Normal"}
                </span>
              </header>
              <p className="mt-3 mb-4 text-[13px] text-panel-muted">
                Cuando se activa, todos los usuarios (excepto Desarrollador y la página de login) verán una pantalla de mantenimiento.
              </p>
              <label className="panel-label">Mensaje para mostrar</label>
              <textarea value={maintMsg} onChange={e => setMaintMsg(e.target.value)} rows={3}
                className="panel-input mb-4 resize-none" />
              <button onClick={toggleMaintenance} disabled={savingMaint}
                className={maintOn ? "panel-btn bg-state-ok text-[#0c2418] hover:bg-state-ok/90 w-full" : "panel-btn-danger w-full"}>
                {savingMaint ? "Guardando..." : maintOn ? "Desactivar mantenimiento" : "Activar mantenimiento"}
              </button>
            </section>

            <section id="consola-notificaciones" className="panel-card p-5 sm:p-6 scroll-mt-6">
              {sectionTitle(Megaphone, "Notificación masiva")}
              <form onSubmit={sendBroadcast} className="space-y-3.5 mt-4">
                <div>
                  <label className="panel-label">Destinatarios</label>
                  <PanelSelect value={bcRole} onChange={setBcRole} ariaLabel="Destinatarios" options={ROLES} />
                </div>
                <div>
                  <label className="panel-label">Título *</label>
                  <input required value={bcTitle} onChange={e => setBcTitle(e.target.value)} className="panel-input" />
                </div>
                <div>
                  <label className="panel-label">Mensaje *</label>
                  <textarea required rows={3} value={bcMessage} onChange={e => setBcMessage(e.target.value)} className="panel-input resize-none" />
                </div>
                <div>
                  <label className="panel-label">Link (opcional)</label>
                  <input value={bcLink} onChange={e => setBcLink(e.target.value)} placeholder="/panel/dashboard" className="panel-input" />
                </div>
                <button disabled={sendingBc} type="submit" className="panel-btn-primary w-full py-3">
                  {sendingBc ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  {sendingBc ? "Enviando..." : "Enviar notificación"}
                </button>
              </form>
            </section>
          </div>

          {/* Uso de páginas */}
          <section id="consola-uso" className="lg:col-span-2 panel-card p-5 sm:p-6 scroll-mt-6">
            {sectionTitle(BarChart3, "Páginas más usadas (últimos 30 días)")}
            {loadingUsage ? (
              <div className="space-y-3 mt-5">{[1, 2, 3, 4].map(i => <div key={i} className="h-8 rounded-lg bg-white/[0.03] animate-pulse" />)}</div>
            ) : pageUsage.length === 0 ? (
              <p className="mt-4 text-panel-dim text-sm">No hay datos de uso todavía.</p>
            ) : (
              <ol className="space-y-3.5 mt-5">
                {pageUsage.slice(0, 15).map((p, i) => {
                  const max = pageUsage[0].count;
                  const pct = (p.count / max) * 100;
                  return (
                    <li key={p.pathname} className="flex items-center gap-3">
                      <span className="w-6 shrink-0 text-xs font-semibold text-panel-dim tabular-nums">{i + 1}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between gap-3 text-[13px] mb-1.5">
                          <span className="text-brand-cream font-mono truncate">{p.pathname}</span>
                          <span className="text-panel-muted font-semibold tabular-nums">{p.count}</span>
                        </div>
                        <div className="w-full h-1.5 bg-panel-bg rounded-full overflow-hidden">
                          <div className={`h-full rounded-full ${i === 0 ? 'bg-blue-400' : 'bg-blue-500/80'}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {/* Sistema */}
          <section id="consola-sistema" className="panel-card p-5 sm:p-6 scroll-mt-6">
            {sectionTitle(Activity, "Sistema")}
            <div className="mt-4">
              {groupTitle(Cpu, "Dispositivo")}
              <ul>
                {statRow("Memoria del dispositivo", perf.deviceMemory ? perf.deviceMemory + " GB" : "N/D")}
                {statRow("Núcleos CPU", perf.cores || "N/D")}
                {statRow("Conexión", perf.connection || "N/D")}
              </ul>

              {groupTitle(MemoryStick, "Memoria JS")}
              {perf.memory ? (
                <ul>
                  {statRow("Usada", formatBytes(perf.memory.usedJSHeapSize))}
                  {statRow("Total asignada", formatBytes(perf.memory.totalJSHeapSize))}
                  {statRow("Límite", formatBytes(perf.memory.jsHeapSizeLimit))}
                </ul>
              ) : <p className="py-2 text-[13px] text-panel-dim">Disponible solo en Chrome/Edge.</p>}

              {groupTitle(HardDrive, "Biblioteca")}
              <ul>
                {statRow("Archivos totales", libStats.count)}
                {statRow("Tamaño total", formatBytes(libStats.totalSize))}
              </ul>

              {storageEstimate && (
                <>
                  {groupTitle(HardDrive, "Almacenamiento del navegador")}
                  <ul>
                    {statRow("Usado", storageEstimate.usage ? formatBytes(storageEstimate.usage) : "N/D")}
                    {statRow("Cuota", storageEstimate.quota ? formatBytes(storageEstimate.quota) : "N/D")}
                  </ul>
                </>
              )}

              {groupTitle(Info, "Versiones")}
              {version ? (
                <ul>
                  {statRow("Next.js", version.next, true)}
                  {statRow("React", version.react, true)}
                  {statRow("Supabase JS", version.supabase, true)}
                  {statRow("Node", version.node, true)}
                </ul>
              ) : <Loader2 className="my-2 h-4 w-4 animate-spin text-panel-dim" />}
            </div>
          </section>
        </div>
      </div>

      {confirmClear && (
        <ConfirmDialog
          title="¿Borrar todos los logs?"
          message="Se eliminarán todos los registros de errores. Esta acción no se puede deshacer."
          confirmLabel="Sí, borrar todo"
          busyLabel="Borrando..."
          isProcessing={isClearing}
          onCancel={() => setConfirmClear(false)}
          onConfirm={clearLogs}
        />
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
