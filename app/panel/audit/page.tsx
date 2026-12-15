// app/panel/audit/page.tsx
import { Wrench } from "lucide-react";

export default function AuditPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center p-6 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/10 text-amber-500">
        <Wrench className="h-6 w-6" />
      </div>

      <span className="mb-2 inline-flex items-center rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-600 dark:text-amber-400">
        En mantenimiento
      </span>

      <h1 className="text-xl font-semibold tracking-tight">
        Sección de Auditoría
      </h1>

      <p className="mt-2 max-w-md text-sm text-muted-foreground">
        Esta sección se encuentra en mantenimiento por el momento. Estará disponible nuevamente muy pronto.
      </p>
    </div>
  );
}

/*// app/panel/audit/page.tsx
"use client";

import { useEffect, useState, useMemo } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import { createClient } from "@/utils/supabase/client";
import { formatDateTimeMDY } from "@/utils/formatDate";
import { 
  History, Loader2, User, Filter, PlusCircle, Pencil, Trash2, 
  RefreshCw, FileText, X 
} from "lucide-react";

type AuditLog = {
  id: string; user_id: string | null; user_name: string | null; user_role: string | null;
  action: string; entity_type: string | null; entity_id: string | null;
  description: string | null; metadata: any; created_at: string;
};

const ROLE_LABELS: Record<string, string> = {
  developer: 'Desarrollador', admin: 'Administrador', supervisor: 'Supervisor',
  community: 'Community Manager', filmmaker: 'Filmmaker', designer: 'Diseñador',
};

const ENTITY_LABELS: Record<string, string> = {
  jobs: 'Proyectos', clients: 'Clientes', payments: 'Pagos', visits: 'Agenda',
  profiles: 'Usuarios', portfolio_items: 'Portafolio', library_files: 'Biblioteca',
  download_requests: 'Solicitudes', folders: 'Carpetas', project_resources: 'Recursos',
};

export default function AuditPage() {
  const supabase = useMemo(() => createClient(), []);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterAction, setFilterAction] = useState('');
  const [filterEntity, setFilterEntity] = useState('');
  const [searchUser, setSearchUser] = useState('');

  const fetchLogs = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    const { data } = await supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200);
    if (data) setLogs(data as AuditLog[]);
    setLoading(false);
  };

  useEffect(() => {
    fetchLogs();
    const channel = supabase
      .channel(`audit-rt-${Math.random().toString(36).substring(7)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'audit_logs' }, () => fetchLogs(false))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [supabase]);

  const filtered = logs.filter(log => {
    if (filterAction && log.action !== filterAction) return false;
    if (filterEntity && log.entity_type !== filterEntity) return false;
    if (searchUser && !(log.user_name || '').toLowerCase().includes(searchUser.toLowerCase())) return false;
    return true;
  });

  const actionIcon = (action: string) => {
    if (action === 'create') return <PlusCircle className="h-4 w-4 text-green-400" />;
    if (action === 'update') return <Pencil className="h-4 w-4 text-blue-400" />;
    if (action === 'delete') return <Trash2 className="h-4 w-4 text-red-400" />;
    return <FileText className="h-4 w-4 text-gray-400" />;
  };

  return (
    <>
      <PanelNavbar title="Registro de Auditoría" />
      
      <div className="p-8 max-w-[1400px] mx-auto w-full">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div>
            <h2 className="text-xl font-bold text-brand-cream mb-1 flex items-center gap-2">
              <History className="h-5 w-5 text-blue-400" /> Auditoría
            </h2>
            <p className="text-gray-400 text-sm">Registro automático de todas las acciones. Se limpia cada 90 días.</p>
          </div>
          <button onClick={() => fetchLogs()} className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-brand-cream px-4 py-2 rounded-xl text-sm">
            <RefreshCw className="h-4 w-4" /> Actualizar
          </button>
        </div>

        <div className="bg-[#19212f] rounded-2xl border border-white/5 p-4 mb-6 flex flex-wrap gap-3 items-center">
          <Filter className="h-4 w-4 text-gray-500" />
          <select value={filterAction} onChange={e => setFilterAction(e.target.value)} className="bg-[#070a12] border border-white/10 rounded-xl px-3 py-2 text-sm text-brand-cream">
            <option value="">Todas las acciones</option>
            <option value="create">Crear</option>
            <option value="update">Actualizar</option>
            <option value="delete">Eliminar</option>
          </select>
          <select value={filterEntity} onChange={e => setFilterEntity(e.target.value)} className="bg-[#070a12] border border-white/10 rounded-xl px-3 py-2 text-sm text-brand-cream">
            <option value="">Todas las entidades</option>
            {Object.entries(ENTITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <div className="relative">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
            <input type="text" value={searchUser} onChange={e => setSearchUser(e.target.value)} placeholder="Buscar usuario..." className="bg-[#070a12] border border-white/10 rounded-xl pl-9 pr-3 py-2 text-sm text-brand-cream" />
          </div>
          {(filterAction || filterEntity || searchUser) && (
            <button onClick={() => { setFilterAction(''); setFilterEntity(''); setSearchUser(''); }} className="text-xs text-gray-400 hover:text-white flex items-center gap-1">
              <X className="h-3 w-3" /> Limpiar
            </button>
          )}
          <span className="ml-auto text-xs text-gray-500">{filtered.length} registros</span>
        </div>

        <div className="bg-[#19212f] rounded-3xl border border-white/5 shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="border-b border-white/5 bg-[#0f1520]">
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Fecha</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Usuario</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Rol</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Acción</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Entidad</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Descripción</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} className="text-center py-20"><Loader2 className="w-8 h-8 text-blue-500 animate-spin mx-auto" /></td></tr>
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={6} className="text-center py-20 text-gray-500">No hay registros.</td></tr>
                ) : (
                  filtered.map(log => (
                    <tr key={log.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                      <td className="px-6 py-4 text-xs text-gray-400 font-mono">{formatDateTimeMDY(log.created_at)}</td>
                      <td className="px-6 py-4 text-sm text-brand-cream">{log.user_name || 'Sistema'}</td>
                      <td className="px-6 py-4 text-xs text-gray-400">{ROLE_LABELS[log.user_role || ''] || log.user_role || '-'}</td>
                      <td className="px-6 py-4 flex items-center gap-2 text-sm text-gray-300">
                        {actionIcon(log.action)} {log.action}
                      </td>
                      <td className="px-6 py-4 text-xs text-gray-400">{ENTITY_LABELS[log.entity_type || ''] || log.entity_type || '-'}</td>
                      <td className="px-6 py-4 text-sm text-gray-300">{log.description}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}*/