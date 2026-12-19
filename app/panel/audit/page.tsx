// app/panel/audit/page.tsx
"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { useRealtimeRefetch } from "@/hooks/useRealtimeRefetch";
import { formatDateTimeMDY } from "@/utils/formatDate";
import { 
  History, Loader2, User, Filter, PlusCircle, Pencil, Trash2, 
  RefreshCw, FileText, X, ChevronLeft, ChevronRight, LogIn, AlertTriangle 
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

const PAGE_SIZE = 25;

export default function AuditPage() {
  const supabase = useMemo(() => createClient(), []);
  const { profile } = useSession();
  // Solo el developer borra registros (la BD también lo exige: policy de DELETE en audit_logs)
  const canDelete = profile?.role === 'developer';
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const [filterAction, setFilterAction] = useState('');
  const [filterEntity, setFilterEntity] = useState('');
  const [searchUser, setSearchUser] = useState('');

  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const fetchLogs = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    const from = (page - 1) * PAGE_SIZE;
    const to = from + PAGE_SIZE - 1;

    let query = supabase.from('audit_logs').select('*', { count: 'exact' });
    if (filterAction) query = query.eq('action', filterAction);
    if (filterEntity) query = query.eq('entity_type', filterEntity);
    if (searchUser) query = query.ilike('user_name', `%${searchUser}%`);

    const { data, count, error } = await query
      .order('created_at', { ascending: false })
      .range(from, to);

    if (!error && data) {
      // Si se borraron registros y esta página quedó vacía, ir a la última que tenga datos
      if (data.length === 0 && page > 1 && count !== null && count > 0) {
        setPage(Math.ceil(count / PAGE_SIZE));
        return;
      }
      setLogs(data as AuditLog[]);
      if (count !== null) setTotal(count);
      // Quitar de la selección los registros que ya no están en la página
      const visible = new Set((data as AuditLog[]).map(l => l.id));
      setSelectedIds(prev => {
        const next = new Set(Array.from(prev).filter(id => visible.has(id)));
        return next.size === prev.size ? prev : next;
      });
    }
    setLoading(false);
  }, [supabase, page, filterAction, filterEntity, searchUser]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);
  useEffect(() => { setPage(1); setSelectedIds(new Set()); }, [filterAction, filterEntity, searchUser]);
  useEffect(() => { setSelectedIds(new Set()); }, [page]);

  // Tiempo real: los registros nuevos solo recargan la página 1 (en las demás moverían las filas
  // mientras se leen); un borrado recarga cualquier página para que no queden filas fantasma.
  useRealtimeRefetch(
    'audit-rt',
    [{ table: 'audit_logs', event: 'INSERT' }, { table: 'audit_logs', event: 'DELETE' }],
    (change) => {
      if (change.eventType === 'DELETE' || page === 1) fetchLogs(false);
    }
  );

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedIds.size === logs.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(logs.map(l => l.id)));
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.size === 0 || !canDelete) return;
    setIsDeleting(true);
    setDeleteError(null);
    const ids = Array.from(selectedIds);
    // .select() devuelve las filas borradas: si la policy no lo permite no hay error, solo 0 filas
    const { data, error } = await supabase.from('audit_logs').delete().in('id', ids).select('id');
    setIsDeleting(false);
    if (error || !data || data.length === 0) {
      setDeleteError(error ? 'No se pudo eliminar: ' + error.message : 'No tienes permiso para eliminar estos registros.');
      return;
    }
    setConfirmDelete(false);
    setSelectedIds(new Set());
    fetchLogs(false);
  };

  const actionIcon = (action: string) => {
    if (action === 'create') return <PlusCircle className="h-4 w-4 text-green-400" />;
    if (action === 'update') return <Pencil className="h-4 w-4 text-blue-400" />;
    if (action === 'delete') return <Trash2 className="h-4 w-4 text-red-400" />;
    if (action === 'login') return <LogIn className="h-4 w-4 text-blue-400" />;
    return <FileText className="h-4 w-4 text-gray-400" />;
  };

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const goToPage = (p: number) => { if (p >= 1 && p <= totalPages) setPage(p); };
  const allSelected = logs.length > 0 && selectedIds.size === logs.length;

  return (
    <>
      <PanelNavbar title="Registro de Auditoría" />
      
      <div className="p-8 max-w-[1400px] mx-auto w-full" style={{ colorScheme: 'dark' }}>
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
              <History className="h-5 w-5 text-blue-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-brand-cream flex items-center gap-2">
                Auditoría
                <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  {total} registros
                </span>
              </h2>
              <p className="text-gray-500 text-xs mt-0.5">Registro automático de acciones. Se limpia cada 90 días.</p>
            </div>
          </div>

          <div className="flex gap-2">
            {canDelete && selectedIds.size > 0 && (
              <button
                onClick={() => { setDeleteError(null); setConfirmDelete(true); }}
                className="flex items-center gap-2 bg-red-600 hover:bg-red-500 text-white px-4 py-2 rounded-xl text-sm font-medium transition-colors"
              >
                <Trash2 className="h-4 w-4" /> Eliminar ({selectedIds.size})
              </button>
            )}
            <button onClick={() => fetchLogs()} className="flex items-center gap-2 bg-[#19212f] hover:bg-white/5 border border-white/5 text-brand-cream px-4 py-2 rounded-xl text-sm transition-colors">
              <RefreshCw className="h-4 w-4" /> Actualizar
            </button>
          </div>
        </div>

        {/* Filtros */}
        <div className="bg-[#19212f] rounded-2xl border border-white/5 p-3 mb-6 flex flex-wrap gap-2 items-center">
          <div className="flex items-center gap-2 px-2">
            <Filter className="h-4 w-4 text-gray-500" />
            <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Filtros</span>
          </div>
          <select
            value={filterAction}
            onChange={e => setFilterAction(e.target.value)}
            className="bg-[#070a12] border border-white/10 rounded-lg px-3 py-1.5 text-sm text-brand-cream focus:outline-none focus:border-blue-500 transition-colors"
          >
            <option value="">Todas las acciones</option>
            <option value="create">Crear</option>
            <option value="update">Actualizar</option>
            <option value="delete">Eliminar</option>
            <option value="login">Login</option>
          </select>
          <select
            value={filterEntity}
            onChange={e => setFilterEntity(e.target.value)}
            className="bg-[#070a12] border border-white/10 rounded-lg px-3 py-1.5 text-sm text-brand-cream focus:outline-none focus:border-blue-500 transition-colors"
          >
            <option value="">Todas las entidades</option>
            {Object.entries(ENTITY_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <div className="relative">
            <User className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-gray-500" />
            <input
              type="text"
              value={searchUser}
              onChange={e => setSearchUser(e.target.value)}
              placeholder="Buscar usuario..."
              className="bg-[#070a12] border border-white/10 rounded-lg pl-8 pr-3 py-1.5 text-sm text-brand-cream focus:outline-none focus:border-blue-500 transition-colors w-44"
            />
          </div>
          {(filterAction || filterEntity || searchUser) && (
            <button
              onClick={() => { setFilterAction(''); setFilterEntity(''); setSearchUser(''); }}
              className="text-xs text-gray-400 hover:text-white flex items-center gap-1 px-2 py-1 rounded-lg hover:bg-white/5 transition-colors"
            >
              <X className="h-3 w-3" /> Limpiar filtros
            </button>
          )}
        </div>

        {/* Tabla */}
        <div className="bg-[#19212f] rounded-3xl border border-white/5 shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="border-b border-white/5 bg-[#0f1520]">
                  {canDelete && <th className="px-4 py-3 w-10">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className="w-4 h-4 accent-blue-600 cursor-pointer"
                      title="Seleccionar todo"
                    />
                  </th>}
                  <th className="px-4 py-3 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Fecha</th>
                  <th className="px-4 py-3 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Usuario</th>
                  <th className="px-4 py-3 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Rol</th>
                  <th className="px-4 py-3 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Acción</th>
                  <th className="px-4 py-3 text-[11px] font-semibold text-gray-500 uppercase tracking-wider">Descripción</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={canDelete ? 6 : 5} className="text-center py-20"><Loader2 className="w-8 h-8 text-blue-500 animate-spin mx-auto" /></td></tr>
                ) : logs.length === 0 ? (
                  <tr>
                    <td colSpan={canDelete ? 6 : 5}>
                      <div className="flex flex-col items-center justify-center py-20 text-gray-500">
                        <History className="h-10 w-10 mb-3 text-gray-600" />
                        <p className="text-sm">No hay registros que coincidan.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  logs.map(log => (
                    <tr key={log.id} className={`border-b border-white/5 hover:bg-white/[0.03] transition-colors ${selectedIds.has(log.id) ? 'bg-blue-500/5' : ''}`}>
                      {canDelete && <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(log.id)}
                          onChange={() => toggleSelect(log.id)}
                          className="w-4 h-4 accent-blue-600 cursor-pointer"
                        />
                      </td>}
                      <td className="px-4 py-3 text-xs text-gray-400 font-mono whitespace-nowrap">{formatDateTimeMDY(log.created_at)}</td>
                      <td className="px-4 py-3 text-sm text-brand-cream font-medium">{log.user_name || 'Sistema'}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium bg-white/5 text-gray-400 border border-white/5">
                          {ROLE_LABELS[log.user_role || ''] || log.user_role || '-'}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="flex items-center gap-1.5 text-xs text-gray-300">
                          {actionIcon(log.action)}
                          <span className="capitalize">{log.action}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-300">{log.description}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Paginación */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 mt-6">
            <button
              onClick={() => goToPage(page - 1)}
              disabled={page <= 1}
              className="p-2 bg-[#19212f] hover:bg-white/5 border border-white/5 rounded-lg text-gray-300 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="text-sm text-gray-400">
              Página <span className="text-brand-cream font-medium">{page}</span> de <span className="text-brand-cream font-medium">{totalPages}</span>
            </span>
            <button
              onClick={() => goToPage(page + 1)}
              disabled={page >= totalPages}
              className="p-2 bg-[#19212f] hover:bg-white/5 border border-white/5 rounded-lg text-gray-300 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {confirmDelete && canDelete && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#19212f] w-full max-w-sm rounded-3xl border border-white/10 shadow-2xl p-8 text-center animate-in zoom-in-95">
            <div className="w-16 h-16 bg-red-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="h-8 w-8 text-red-500" />
            </div>
            <h3 className="text-xl font-bold text-brand-cream mb-2">¿Eliminar registros?</h3>
            <p className="text-sm text-gray-400 mb-6">Se eliminarán {selectedIds.size} registro(s) de auditoría permanentemente.</p>
            {deleteError && <p className="text-sm text-red-400 bg-red-500/10 rounded-xl px-4 py-2 mb-4 -mt-2">{deleteError}</p>}
            <div className="flex gap-3">
              <button onClick={() => setConfirmDelete(false)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-brand-cream text-sm font-medium rounded-xl">Cancelar</button>
              <button
                onClick={handleDeleteSelected}
                disabled={isDeleting}
                className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white text-sm font-medium rounded-xl disabled:opacity-50"
              >
                {isDeleting ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}