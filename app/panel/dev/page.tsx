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
  MemoryStick, Send, ShieldAlert, Info
} from "lucide-react";

type DevLog = {
  id: string; level: string; message: string; stack: string | null;
  pathname: string | null; user_id: string | null; user_agent: string | null;
  created_at: string;
};

type SystemSettings = {
  id: number; maintenance_mode: boolean; maintenance_message: string;
};

type VersionInfo = { next: string; react: string; supabase: string; node: string };

const TABS = [
  { id: "logs", label: "Logs", icon: Terminal },
  { id: "perf", label: "Rendimiento", icon: Activity },
  { id: "maint", label: "Mantenimiento", icon: Wrench },
  { id: "broadcast", label: "Notificaciones", icon: Megaphone },
  { id: "usage", label: "Uso de páginas", icon: BarChart3 },
];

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

  const [tab, setTab] = useState("logs");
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
    const { error } = await supabase.from("dev_logs").delete().neq("id", "00000000-0000-0000-0000-000000000000");
    setIsClearing(false);
    setConfirmClear(false);
    if (error) { setToast({ message: "Error al limpiar los logs: " + error.message, type: "error" }); return; }
    setLogs([]);
    setToast({ message: "Logs limpiados", type: "success" });
  };

  if (sessionLoading || !profile || profile.role !== "developer") {
    return <div className="p-8 text-gray-400">Verificando permisos...</div>;
  }

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return bytes + " B";
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
    if (bytes < 1024 * 1024 * 1024) return (bytes / 1024 / 1024).toFixed(1) + " MB";
    return (bytes / 1024 / 1024 / 1024).toFixed(2) + " GB";
  };

  return (
    <>
      <PanelNavbar title="Consola de Desarrollador" />
      <div className="p-8 max-w-[1400px] mx-auto w-full">
        <div className="flex items-center gap-3 mb-6">
          <ShieldAlert className="h-6 w-6 text-blue-400" />
          <div>
            <h2 className="text-xl font-bold text-brand-cream">Consola de Desarrollador</h2>
            <p className="text-gray-400 text-sm">Solo accesible para el rol Desarrollador.</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {TABS.map(t => {
            const Icon = t.icon;
            return (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                  tab === t.id ? "bg-blue-600 text-white" : "bg-[#19212f] text-gray-400 hover:text-white border border-white/5"
                }`}>
                <Icon className="h-4 w-4" /> {t.label}
              </button>
            );
          })}
        </div>

        {tab === "logs" && (
          <div className="bg-[#19212f] rounded-3xl border border-white/5 p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-brand-cream font-semibold flex items-center gap-2"><Terminal className="h-4 w-4" /> Últimos 100 errores</h3>
              <div className="flex gap-2">
                <button onClick={() => supabase.from("dev_logs").select("*").order("created_at", { ascending: false }).limit(100).then(({ data }) => data && setLogs(data as DevLog[]))} className="p-2 bg-white/5 hover:bg-white/10 rounded-lg text-gray-400"><RefreshCw className="h-4 w-4" /></button>
                <button onClick={() => setConfirmClear(true)} className="p-2 bg-red-500/10 hover:bg-red-500/20 rounded-lg text-red-400"><Trash2 className="h-4 w-4" /></button>
              </div>
            </div>
            {loadingLogs ? (
              <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 text-blue-500 animate-spin" /></div>
            ) : logs.length === 0 ? (
              <p className="text-center text-gray-500 py-10">No hay errores registrados.</p>
            ) : (
              <div className="space-y-2 max-h-[600px] overflow-y-auto">
                {logs.map(log => (
                  <div key={log.id} className="bg-[#070a12] rounded-xl p-4 border border-white/5">
                    <div className="flex items-center justify-between mb-2">
                      <span className={`text-xs font-medium px-2 py-0.5 rounded ${
                        log.level === "error" ? "bg-red-500/20 text-red-400" : "bg-yellow-500/20 text-yellow-400"
                      }`}>{log.level}</span>
                      <span className="text-xs text-gray-500 font-mono">{formatDateTimeMDY(log.created_at)}</span>
                    </div>
                    <p className="text-sm text-brand-cream break-words">{log.message}</p>
                    {log.pathname && <p className="text-xs text-gray-500 mt-1">📍 {log.pathname}</p>}
                    {log.stack && <pre className="text-[10px] text-gray-600 mt-2 overflow-x-auto whitespace-pre-wrap">{log.stack.slice(0, 400)}</pre>}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === "perf" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#19212f] rounded-3xl border border-white/5 p-6">
              <h3 className="text-brand-cream font-semibold flex items-center gap-2 mb-4"><Cpu className="h-4 w-4" /> Dispositivo</h3>
              <ul className="space-y-2 text-sm">
                <li className="flex justify-between"><span className="text-gray-400">Memoria del dispositivo</span><span className="text-brand-cream">{perf.deviceMemory ? perf.deviceMemory + " GB" : "N/D"}</span></li>
                <li className="flex justify-between"><span className="text-gray-400">Núcleos CPU</span><span className="text-brand-cream">{perf.cores || "N/D"}</span></li>
                <li className="flex justify-between"><span className="text-gray-400">Conexión</span><span className="text-brand-cream">{perf.connection || "N/D"}</span></li>
              </ul>
            </div>
            <div className="bg-[#19212f] rounded-3xl border border-white/5 p-6">
              <h3 className="text-brand-cream font-semibold flex items-center gap-2 mb-4"><MemoryStick className="h-4 w-4" /> Memoria JS</h3>
              {perf.memory ? (
                <ul className="space-y-2 text-sm">
                  <li className="flex justify-between"><span className="text-gray-400">Usada</span><span className="text-brand-cream">{formatBytes(perf.memory.usedJSHeapSize)}</span></li>
                  <li className="flex justify-between"><span className="text-gray-400">Total asignada</span><span className="text-brand-cream">{formatBytes(perf.memory.totalJSHeapSize)}</span></li>
                  <li className="flex justify-between"><span className="text-gray-400">Límite</span><span className="text-brand-cream">{formatBytes(perf.memory.jsHeapSizeLimit)}</span></li>
                </ul>
              ) : <p className="text-sm text-gray-500">Disponible solo en Chrome/Edge.</p>}
            </div>
            <div className="bg-[#19212f] rounded-3xl border border-white/5 p-6">
              <h3 className="text-brand-cream font-semibold flex items-center gap-2 mb-4"><HardDrive className="h-4 w-4" /> Biblioteca</h3>
              <ul className="space-y-2 text-sm">
                <li className="flex justify-between"><span className="text-gray-400">Archivos totales</span><span className="text-brand-cream">{libStats.count}</span></li>
                <li className="flex justify-between"><span className="text-gray-400">Tamaño total</span><span className="text-brand-cream">{formatBytes(libStats.totalSize)}</span></li>
              </ul>
            </div>
            <div className="bg-[#19212f] rounded-3xl border border-white/5 p-6">
              <h3 className="text-brand-cream font-semibold flex items-center gap-2 mb-4"><Info className="h-4 w-4" /> Versiones</h3>
              {version ? (
                <ul className="space-y-2 text-sm">
                  <li className="flex justify-between"><span className="text-gray-400">Next.js</span><span className="text-brand-cream font-mono">{version.next}</span></li>
                  <li className="flex justify-between"><span className="text-gray-400">React</span><span className="text-brand-cream font-mono">{version.react}</span></li>
                  <li className="flex justify-between"><span className="text-gray-400">Supabase JS</span><span className="text-brand-cream font-mono">{version.supabase}</span></li>
                  <li className="flex justify-between"><span className="text-gray-400">Node</span><span className="text-brand-cream font-mono">{version.node}</span></li>
                </ul>
              ) : <Loader2 className="h-5 w-5 animate-spin text-gray-500" />}
            </div>
            {storageEstimate && (
              <div className="bg-[#19212f] rounded-3xl border border-white/5 p-6 md:col-span-2">
                <h3 className="text-brand-cream font-semibold mb-4">Almacenamiento del navegador</h3>
                <ul className="space-y-2 text-sm">
                  <li className="flex justify-between"><span className="text-gray-400">Usado</span><span className="text-brand-cream">{storageEstimate.usage ? formatBytes(storageEstimate.usage) : "N/D"}</span></li>
                  <li className="flex justify-between"><span className="text-gray-400">Cuota</span><span className="text-brand-cream">{storageEstimate.quota ? formatBytes(storageEstimate.quota) : "N/D"}</span></li>
                </ul>
              </div>
            )}
          </div>
        )}

        {tab === "maint" && (
          <div className="bg-[#19212f] rounded-3xl border border-white/5 p-6 max-w-2xl">
            <h3 className="text-brand-cream font-semibold mb-4 flex items-center gap-2"><Wrench className="h-4 w-4" /> Modo mantenimiento</h3>
            <p className="text-sm text-gray-400 mb-4">
              Cuando se activa, todos los usuarios (excepto Desarrollador y la página de login) verán una pantalla de mantenimiento.
            </p>
            <label className="block text-sm text-gray-400 mb-1">Mensaje para mostrar</label>
            <textarea value={maintMsg} onChange={e => setMaintMsg(e.target.value)} rows={3}
              className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream mb-4 resize-none" />
            <div className="flex items-center justify-between">
              <span className={`text-sm font-medium ${settings?.maintenance_mode ? "text-red-400" : "text-green-400"}`}>
                {settings?.maintenance_mode ? "🔴 Mantenimiento ACTIVO" : "🟢 Servicio normal"}
              </span>
              <button onClick={toggleMaintenance} disabled={savingMaint}
                className={`px-5 py-2.5 rounded-xl text-sm font-medium text-white transition-colors ${
                  settings?.maintenance_mode ? "bg-green-600 hover:bg-green-500" : "bg-red-600 hover:bg-red-500"
                }`}>
                {savingMaint ? "Guardando..." : settings?.maintenance_mode ? "Desactivar mantenimiento" : "Activar mantenimiento"}
              </button>
            </div>
          </div>
        )}

        {tab === "broadcast" && (
          <div className="bg-[#19212f] rounded-3xl border border-white/5 p-6 max-w-2xl">
            <h3 className="text-brand-cream font-semibold mb-4 flex items-center gap-2"><Megaphone className="h-4 w-4" /> Enviar notificación masiva</h3>
            <form onSubmit={sendBroadcast} className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1">Destinatarios</label>
                <select value={bcRole} onChange={e => setBcRole(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream">
                  {ROLES.map(r => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-1">Título *</label>
                <input required value={bcTitle} onChange={e => setBcTitle(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream" />
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-1">Mensaje *</label>
                <textarea required rows={3} value={bcMessage} onChange={e => setBcMessage(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream resize-none" />
              </div>
              <div>
                <label className="block text-sm text-gray-400 mb-1">Link (opcional)</label>
                <input value={bcLink} onChange={e => setBcLink(e.target.value)} placeholder="/panel/dashboard" className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream" />
              </div>
              <button disabled={sendingBc} type="submit" className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3 rounded-xl flex items-center justify-center gap-2 disabled:opacity-50">
                {sendingBc ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                {sendingBc ? "Enviando..." : "Enviar notificación"}
              </button>
            </form>
          </div>
        )}

        {tab === "usage" && (
          <div className="bg-[#19212f] rounded-3xl border border-white/5 p-6 max-w-2xl">
            <h3 className="text-brand-cream font-semibold mb-4 flex items-center gap-2"><BarChart3 className="h-4 w-4" /> Páginas más usadas (últimos 30 días)</h3>
            {loadingUsage ? (
              <Loader2 className="h-5 w-5 animate-spin text-blue-500" />
            ) : pageUsage.length === 0 ? (
              <p className="text-gray-500 text-sm">No hay datos de uso todavía.</p>
            ) : (
              <div className="space-y-2">
                {pageUsage.slice(0, 15).map((p, i) => {
                  const max = pageUsage[0].count;
                  const pct = (p.count / max) * 100;
                  return (
                    <div key={p.pathname} className="flex items-center gap-3">
                      <span className="text-xs text-gray-500 w-6">#{i + 1}</span>
                      <div className="flex-1">
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-brand-cream font-mono">{p.pathname}</span>
                          <span className="text-gray-400">{p.count}</span>
                        </div>
                        <div className="w-full h-1.5 bg-[#070a12] rounded-full overflow-hidden">
                          <div className="h-full bg-blue-500 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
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