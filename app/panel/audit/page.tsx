// app/panel/audit/page.tsx
"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { useRealtimeRefetch } from "@/hooks/useRealtimeRefetch";
import { formatDateTimeMDY } from "@/utils/formatDate";
import { 
  History, User, Filter, PlusCircle, Pencil, Trash2, 
  RefreshCw, FileText, X, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, LogIn, AlertTriangle 
} from "lucide-react";
import PanelSelect from "@/components/PanelSelect";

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
  // "Seleccionar los N registros": todos los que cumplen el filtro, en todas las páginas.
  // cutoff = fecha del registro más nuevo al seleccionar, para no borrar los que lleguen después.
  const [selectAllMatching, setSelectAllMatching] = useState<{ count: number; cutoff: string } | null>(null);
  const [isSelectingAll, setIsSelectingAll] = useState(false);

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
  useEffect(() => { setPage(1); setSelectedIds(new Set()); setSelectAllMatching(null); }, [filterAction, filterEntity, searchUser]);
  useEffect(() => { setSelectedIds(new Set()); setSelectAllMatching(null); }, [page]);

  // Consulta de audit_logs con los mismos filtros de la tabla
  const filteredQuery = (columns: string, opts?: { count: 'exact' }) => {
    let q = supabase.from('audit_logs').select(columns, opts);
    if (filterAction) q = q.eq('action', filterAction);
    if (filterEntity) q = q.eq('entity_type', filterEntity);
    if (searchUser) q = q.ilike('user_name', `%${searchUser}%`);
    return q;
  };

  const selectAllAcrossPages = async () => {
    setIsSelectingAll(true);
    const { data, count, error } = await filteredQuery('created_at', { count: 'exact' })
      .order('created_at', { ascending: false })
      .limit(1);
    setIsSelectingAll(false);
    if (error || !data || data.length === 0 || !count) return;
    setSelectAllMatching({ count, cutoff: (data[0] as unknown as { created_at: string }).created_at });
  };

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
    setSelectAllMatching(null);
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelectAllMatching(null);
    if (selectedIds.size === logs.length) setSelectedIds(new Set());
    else setSelectedIds(new Set(logs.map(l => l.id)));
  };

  // Borra todos los registros que cumplen el filtro (hasta el cutoff), en bloques
  const deleteAllMatching = async (cutoff: string) => {
    const ids: string[] = [];
    for (let from = 0; ; from += 1000) {
      const { data, error } = await filteredQuery('id')
        .lte('created_at', cutoff)
        .order('created_at', { ascending: false })
        .range(from, from + 999);
      if (error) return { deleted: 0, error: error.message };
      const rows = (data || []) as unknown as { id: string }[];
      ids.push(...rows.map(r => r.id));
      if (rows.length < 1000) break;
    }
    let deleted = 0;
    for (let i = 0; i < ids.length; i += 100) {
      const { data, error } = await supabase.from('audit_logs').delete().in('id', ids.slice(i, i + 100)).select('id');
      if (error) return { deleted, error: error.message };
      deleted += data?.length || 0;
    }
    return { deleted, error: null as string | null };
  };

  const handleDeleteSelected = async () => {
    if (!canDelete) return;
    if (selectAllMatching) {
      setIsDeleting(true);
      setDeleteError(null);
      const { deleted, error } = await deleteAllMatching(selectAllMatching.cutoff);
      setIsDeleting(false);
      if (error || deleted === 0) {
        setDeleteError(error
          ? `No se pudo terminar de eliminar (${deleted} eliminados): ${error}`
          : 'No tienes permiso para eliminar estos registros.');
        fetchLogs(false);
        return;
      }
      setConfirmDelete(false);
      setSelectAllMatching(null);
      setSelectedIds(new Set());
      if (page !== 1) setPage(1); else fetchLogs(false);
      return;
    }
    if (selectedIds.size === 0) return;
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

  const ACTION_STYLES: Record<string, { label: string; cls: string; icon: JSX.Element }> = {
    create: { label: 'Crear', cls: 'bg-state-ok/[0.12] text-state-ok', icon: <PlusCircle className="h-3.5 w-3.5" /> },
    update: { label: 'Actualizar', cls: 'bg-blue-400/[0.12] text-blue-400', icon: <Pencil className="h-3.5 w-3.5" /> },
    delete: { label: 'Eliminar', cls: 'bg-state-danger/[0.12] text-state-danger', icon: <Trash2 className="h-3.5 w-3.5" /> },
    login: { label: 'Login', cls: 'bg-white/[0.06] text-brand-cream/85', icon: <LogIn className="h-3.5 w-3.5" /> },
  };

  const actionBadge = (action: string) => {
    const s = ACTION_STYLES[action];
    return (
      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold whitespace-nowrap ${s ? s.cls : 'bg-white/[0.06] text-panel-muted'}`}>
        {s ? s.icon : <FileText className="h-3.5 w-3.5" />}
        <span className={s ? '' : 'capitalize'}>{s ? s.label : action}</span>
      </span>
    );
  };

  const roleLabel = (log: AuditLog) => ROLE_LABELS[log.user_role || ''] || log.user_role || '-';

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const goToPage = (p: number) => { if (p >= 1 && p <= totalPages) setPage(p); };
  const allSelected = logs.length > 0 && selectedIds.size === logs.length;
  const hasFilters = !!(filterAction || filterEntity || searchUser);
  const selectedCount = selectAllMatching ? selectAllMatching.count : selectedIds.size;

  // Aviso estilo Gmail: con la página entera marcada, ofrece seleccionar todos los registros
  const selectAllBanner = canDelete && allSelected && total > logs.length && (
    <div className="mb-3 flex flex-col sm:flex-row sm:items-center sm:justify-center gap-1.5 sm:gap-3 rounded-xl bg-blue-500/[0.08] ring-1 ring-blue-400/25 px-4 py-2.5 text-center text-[13px] text-brand-cream/90">
      {selectAllMatching ? (
        <>
          <span>Están seleccionados los <b className="font-semibold text-brand-cream tabular-nums">{selectAllMatching.count}</b> registros{hasFilters ? ' que cumplen el filtro' : ''}.</span>
          <button onClick={() => { setSelectAllMatching(null); setSelectedIds(new Set()); }} className="font-semibold text-blue-400 hover:text-blue-300 transition-colors">
            Deshacer selección
          </button>
        </>
      ) : (
        <>
          <span>Seleccionaste los <b className="font-semibold text-brand-cream tabular-nums">{logs.length}</b> registros de esta página.</span>
          <button onClick={selectAllAcrossPages} disabled={isSelectingAll} className="font-semibold text-blue-400 hover:text-blue-300 disabled:opacity-50 transition-colors">
            {isSelectingAll ? 'Seleccionando...' : `Seleccionar los ${total} registros${hasFilters ? ' que cumplen el filtro' : ''}`}
          </button>
        </>
      )}
    </div>
  );

  const emptyState = (
    <div className="flex flex-col items-center justify-center py-16 md:py-20 px-6 text-center">
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-panel-raised text-panel-dim ring-1 ring-panel-line">
        <History className="h-6 w-6" />
      </span>
      <p className="text-sm text-panel-muted">No hay registros que coincidan.</p>
    </div>
  );

  const checkboxCls = "w-4 h-4 accent-blue-500 cursor-pointer";

  return (
    <>
      <PanelNavbar title="Registro de Auditoría" />

      <div className="px-4 pt-8 pb-24 md:px-10 md:py-10 max-w-[1280px] mx-auto w-full" style={{ colorScheme: 'dark' }}>
        {/* Header */}
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-end gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-brand-cream flex items-center gap-3">
              Auditoría
              <span className="rounded-full bg-blue-400/[0.12] px-2.5 py-1 text-xs font-semibold text-blue-400 tabular-nums tracking-normal">
                {total} registros
              </span>
            </h2>
            <p className="mt-1 text-sm text-panel-muted">Registro automático de acciones. Se limpia cada 90 días.</p>
          </div>

          <div className="flex gap-2">
            {canDelete && selectedCount > 0 && (
              <button
                onClick={() => { setDeleteError(null); setConfirmDelete(true); }}
                className="panel-btn-danger flex-1 md:flex-none"
              >
                <Trash2 className="h-4 w-4" /> Eliminar ({selectedCount})
              </button>
            )}
            <button onClick={() => fetchLogs()} className="panel-btn-secondary flex-1 md:flex-none">
              <RefreshCw className="h-4 w-4" /> Actualizar
            </button>
          </div>
        </div>

        {/* Filtros */}
        <div className="panel-card p-3 mb-6 grid grid-cols-1 gap-2 md:flex md:flex-wrap md:items-center">
          <div className="flex items-center gap-2 px-1.5 md:pr-2">
            <Filter className="h-4 w-4 text-panel-dim" />
            <span className="text-[13px] font-medium text-panel-muted">Filtros</span>
          </div>
          <PanelSelect
            value={filterAction}
            onChange={setFilterAction}
            ariaLabel="Filtrar por acción"
            className="md:w-48"
            options={[
              { value: '', label: 'Todas las acciones' },
              { value: 'create', label: 'Crear' },
              { value: 'update', label: 'Actualizar' },
              { value: 'delete', label: 'Eliminar' },
              { value: 'login', label: 'Login' },
            ]}
          />
          <PanelSelect
            value={filterEntity}
            onChange={setFilterEntity}
            ariaLabel="Filtrar por sección"
            className="md:w-52"
            options={[{ value: '', label: 'Todas las entidades' }, ...Object.entries(ENTITY_LABELS).map(([k, v]) => ({ value: k, label: v }))]}
          />
          <div className="relative md:w-56">
            <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
            <input
              type="text"
              value={searchUser}
              onChange={e => setSearchUser(e.target.value)}
              placeholder="Buscar usuario..."
              aria-label="Buscar usuario"
              className="panel-input py-2 pl-9 text-sm"
            />
          </div>
          {hasFilters && (
            <button
              onClick={() => { setFilterAction(''); setFilterEntity(''); setSearchUser(''); }}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-[13px] font-medium text-panel-muted hover:text-brand-cream hover:bg-white/[0.06] transition-colors"
            >
              <X className="h-3.5 w-3.5" /> Limpiar filtros
            </button>
          )}
        </div>

        {selectAllBanner}

        {/* Celular: tarjetas */}
        <div className="md:hidden">
          {canDelete && !loading && logs.length > 0 && (
            <label className="mb-3 flex items-center gap-2.5 px-1 text-[13px] text-panel-muted cursor-pointer">
              <input type="checkbox" checked={allSelected} onChange={toggleSelectAll} className={checkboxCls} />
              Seleccionar todo
            </label>
          )}
          <div className="space-y-3">
            {loading ? (
              [1, 2, 3, 4].map(i => <div key={i} className="h-28 rounded-2xl bg-panel-surface shadow-card animate-pulse" />)
            ) : logs.length === 0 ? (
              <div className="panel-card">{emptyState}</div>
            ) : (
              logs.map(log => (
                <div key={log.id} className={`panel-card p-4 transition-colors ${selectedIds.has(log.id) ? 'ring-1 ring-blue-400/50 bg-blue-500/[0.06]' : ''}`}>
                  <div className="flex items-start gap-3">
                    {canDelete && (
                      <input
                        type="checkbox"
                        checked={selectedIds.has(log.id)}
                        onChange={() => toggleSelect(log.id)}
                        aria-label="Seleccionar registro"
                        className={`${checkboxCls} mt-1 shrink-0`}
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        {actionBadge(log.action)}
                        <span className="text-[12px] text-panel-dim tabular-nums whitespace-nowrap">{formatDateTimeMDY(log.created_at)}</span>
                      </div>
                      <p className="mt-2.5 text-[14px] text-brand-cream/90 [overflow-wrap:anywhere]">{log.description}</p>
                      <p className="mt-1.5 text-[12.5px] text-panel-dim">
                        <span className="text-panel-muted font-medium">{log.user_name || 'Sistema'}</span> · {roleLabel(log)}
                      </p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Computadora: tabla */}
        <div className="hidden md:block bg-panel-surface rounded-2xl shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[860px]">
              <thead>
                <tr className="border-b border-panel-line2">
                  {canDelete && <th className="pl-6 pr-2 py-3.5 w-10">
                    <input
                      type="checkbox"
                      checked={allSelected}
                      onChange={toggleSelectAll}
                      className={checkboxCls}
                      title="Seleccionar todo"
                      aria-label="Seleccionar todo"
                    />
                  </th>}
                  <th className={`${canDelete ? 'pl-3' : 'pl-6'} pr-4 py-3.5 text-[13px] font-medium text-panel-muted`}>Fecha</th>
                  <th className="px-4 py-3.5 text-[13px] font-medium text-panel-muted">Usuario</th>
                  <th className="px-4 py-3.5 text-[13px] font-medium text-panel-muted">Acción</th>
                  <th className="pl-4 pr-6 py-3.5 text-[13px] font-medium text-panel-muted">Descripción</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  [1, 2, 3, 4, 5].map(i => (
                    <tr key={i} className="animate-pulse border-b border-panel-line">
                      <td colSpan={canDelete ? 5 : 4} className="px-6 py-4"><div className="h-6 bg-white/[0.04] rounded-md"></div></td>
                    </tr>
                  ))
                ) : logs.length === 0 ? (
                  <tr><td colSpan={canDelete ? 5 : 4}>{emptyState}</td></tr>
                ) : (
                  logs.map(log => (
                    <tr key={log.id} className={`border-b border-panel-line last:border-0 transition-colors ${selectedIds.has(log.id) ? 'bg-blue-500/[0.07]' : 'hover:bg-white/[0.025]'}`}>
                      {canDelete && <td className="pl-6 pr-2 py-3.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.has(log.id)}
                          onChange={() => toggleSelect(log.id)}
                          aria-label="Seleccionar registro"
                          className={checkboxCls}
                        />
                      </td>}
                      <td className={`${canDelete ? 'pl-3' : 'pl-6'} pr-4 py-3.5 text-[13px] text-panel-muted tabular-nums whitespace-nowrap`}>{formatDateTimeMDY(log.created_at)}</td>
                      <td className="px-4 py-3.5">
                        <p className="text-sm font-semibold text-brand-cream whitespace-nowrap">{log.user_name || 'Sistema'}</p>
                        <p className="text-xs text-panel-dim whitespace-nowrap">{roleLabel(log)}</p>
                      </td>
                      <td className="px-4 py-3.5">{actionBadge(log.action)}</td>
                      <td className="pl-4 pr-6 py-3.5 text-sm text-brand-cream/85 [overflow-wrap:anywhere]">{log.description}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Paginación */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 mt-6">
            <button
              onClick={() => goToPage(1)}
              disabled={page <= 1}
              aria-label="Primera página"
              title="Primera página"
              className="panel-icon-btn h-9 w-9 bg-panel-surface shadow-card text-brand-cream/85 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronsLeft className="h-4 w-4" />
            </button>
            <button
              onClick={() => goToPage(page - 1)}
              disabled={page <= 1}
              aria-label="Página anterior"
              className="panel-icon-btn h-9 w-9 bg-panel-surface shadow-card text-brand-cream/85 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-1.5 text-sm text-panel-muted tabular-nums">
              Página <span className="text-brand-cream font-semibold">{page}</span> de <span className="text-brand-cream font-semibold">{totalPages}</span>
            </span>
            <button
              onClick={() => goToPage(page + 1)}
              disabled={page >= totalPages}
              aria-label="Página siguiente"
              className="panel-icon-btn h-9 w-9 bg-panel-surface shadow-card text-brand-cream/85 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <button
              onClick={() => goToPage(totalPages)}
              disabled={page >= totalPages}
              aria-label="Última página"
              title="Última página"
              className="panel-icon-btn h-9 w-9 bg-panel-surface shadow-card text-brand-cream/85 disabled:opacity-30 disabled:cursor-not-allowed"
            >
              <ChevronsRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>

      {confirmDelete && canDelete && (
        <div className="panel-overlay z-[70]">
          <div className="panel-modal w-full max-w-md p-7 text-center">
            <div className="w-14 h-14 bg-state-danger/[0.12] rounded-2xl ring-1 ring-state-danger/25 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="h-6 w-6 text-state-danger" />
            </div>
            <h3 className="text-xl font-display font-bold tracking-[-0.01em] text-brand-cream mb-2">¿Eliminar registros?</h3>
            <p className="text-sm text-panel-muted mb-6">
              Se eliminarán <span className="font-semibold text-brand-cream tabular-nums">{selectedCount}</span> registro(s) de auditoría permanentemente
              {selectAllMatching ? (hasFilters ? ', todos los que cumplen el filtro actual en todas las páginas.' : ', todos los de todas las páginas.') : '.'}
            </p>
            {deleteError && <p className="text-sm text-state-danger bg-state-danger/[0.12] rounded-xl px-4 py-2 mb-4 -mt-2">{deleteError}</p>}
            <div className="flex gap-3">
              <button onClick={() => setConfirmDelete(false)} className="panel-btn-secondary flex-1 py-3">Cancelar</button>
              <button
                onClick={handleDeleteSelected}
                disabled={isDeleting}
                className="panel-btn-danger flex-1 py-3"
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
