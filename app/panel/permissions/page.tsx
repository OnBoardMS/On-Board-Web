// app/panel/permissions/page.tsx
"use client";

import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { formatDateTimeMDY } from "@/utils/formatDate";
import { 
  CheckCircle2, XCircle, Clock, Loader2, FileText, ExternalLink, 
  ShieldCheck, Folder 
} from "lucide-react";

type Request = {
  id: string; file_id: string; user_id: string;
  status: 'pending' | 'approved' | 'rejected' | 'used';
  requested_at: string; resolved_at: string | null;
  resolved_by: string | null; used_at: string | null;
  file?: { id: string; name: string; file_url: string; folder_id: string | null; folder?: { id: string; name: string } | null } | null;
  user?: { id: string; first_name: string; last_name: string; role: string } | null;
};

const ROLE_LABELS: Record<string, string> = {
  developer: 'Desarrollador', admin: 'Administrador', supervisor: 'Supervisor',
  community: 'Community Manager', filmmaker: 'Filmmaker', designer: 'Diseñador',
};

export default function PermissionsPage() {
  const supabase = useMemo(() => createClient(), []);
  const { user } = useSession();

  const [requests, setRequests] = useState<Request[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'pending' | 'all'>('pending');
  const [processing, setProcessing] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const fetchRequests = async (showLoading = true) => {
    if (showLoading) setLoading(true);

    // FK explícito para desambiguar: user_id (no resolved_by)
    const { data, error } = await supabase
      .from('download_requests')
      .select(`
        *,
        file:library_files(id, name, file_url, folder_id, folder:folders(id, name)),
        user:profiles!download_requests_user_id_fkey(id, first_name, last_name, role)
      `)
      .order('requested_at', { ascending: false })
      .limit(100);

    if (error) {
      console.error('Error cargando solicitudes:', error);
      setToast({ message: 'Error al cargar: ' + error.message, type: 'error' });
    }

    if (data) setRequests(data as any);
    setLoading(false);
  };

  useEffect(() => {
    fetchRequests();
    const channel = supabase
      .channel(`permissions-rt-${Math.random().toString(36).substring(7)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'download_requests' }, () => fetchRequests(false))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [supabase]);

  const handleApprove = async (request: Request) => {
    setProcessing(request.id);
    const { error } = await supabase.from('download_requests').update({
      status: 'approved',
      resolved_at: new Date().toISOString(),
      resolved_by: user?.id,
    }).eq('id', request.id);

    if (!error) {
      await supabase.from('notifications').insert({
        user_id: request.user_id,
        title: 'Descarga aprobada',
        message: `Tu solicitud para descargar "${request.file?.name}" fue aprobada. Ve a la biblioteca y haz clic en descargar.`,
        link: '/panel/library' + (request.file?.folder_id ? `?folder=${request.file.folder_id}` : ''),
      });
      setToast({ message: 'Solicitud aprobada', type: 'success' });
    } else {
      setToast({ message: 'Error: ' + error.message, type: 'error' });
    }
    setProcessing(null);
    fetchRequests(false);
  };

  const handleReject = async (request: Request) => {
    setProcessing(request.id);
    const { error } = await supabase.from('download_requests').update({
      status: 'rejected',
      resolved_at: new Date().toISOString(),
      resolved_by: user?.id,
    }).eq('id', request.id);

    if (!error) {
      await supabase.from('notifications').insert({
        user_id: request.user_id,
        title: 'Descarga rechazada',
        message: `Tu solicitud para descargar "${request.file?.name}" fue rechazada.`,
        link: '/panel/library',
      });
      setToast({ message: 'Solicitud rechazada', type: 'success' });
    } else {
      setToast({ message: 'Error: ' + error.message, type: 'error' });
    }
    setProcessing(null);
    fetchRequests(false);
  };

  const filtered = filter === 'pending' ? requests.filter(r => r.status === 'pending') : requests;

  const pendingCount = requests.filter(r => r.status === 'pending').length;

  const statusBadge = (status: string) => {
    switch (status) {
      case 'pending': return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-state-warn/[0.12] text-state-warn"><Clock className="h-3 w-3" /> Pendiente</span>;
      case 'approved': return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-state-ok/[0.12] text-state-ok"><CheckCircle2 className="h-3 w-3" /> Aprobada</span>;
      case 'rejected': return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-state-danger/[0.12] text-state-danger"><XCircle className="h-3 w-3" /> Rechazada</span>;
      case 'used': return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-400/[0.12] text-blue-400"><CheckCircle2 className="h-3 w-3" /> Usada</span>;
      default: return null;
    }
  };

  const fileLink = (request: Request) => (
    <div className="flex items-start gap-2.5 min-w-0">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-400/10 text-blue-400">
        <FileText className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <Link
          href={`/panel/library${request.file?.folder_id ? `?folder=${request.file.folder_id}` : ''}`}
          className="inline-flex max-w-full items-center gap-1 text-sm font-medium text-brand-cream hover:text-blue-400 transition-colors"
        >
          <span className="truncate">{request.file?.name}</span>
          <ExternalLink className="h-3 w-3 shrink-0" />
        </Link>
        {request.file?.folder && (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-panel-dim">
            <Folder className="h-3 w-3 shrink-0" /> <span className="truncate">{request.file.folder.name}</span>
          </p>
        )}
      </div>
    </div>
  );

  const actionButtons = (request: Request, mobile = false) => (
    <>
      <button
        onClick={() => handleApprove(request)}
        disabled={processing === request.id}
        className={`panel-btn bg-state-ok/[0.12] text-state-ok hover:bg-state-ok/20 disabled:opacity-50 ${mobile ? 'flex-1 py-2.5 text-[13px]' : 'px-3 py-1.5 text-xs rounded-lg'}`}
      >
        {processing === request.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
        Aprobar
      </button>
      <button
        onClick={() => handleReject(request)}
        disabled={processing === request.id}
        className={`panel-btn bg-state-danger/[0.12] text-state-danger hover:bg-state-danger/20 disabled:opacity-50 ${mobile ? 'flex-1 py-2.5 text-[13px]' : 'px-3 py-1.5 text-xs rounded-lg'}`}
      >
        {processing === request.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <XCircle className="h-3.5 w-3.5" />}
        Rechazar
      </button>
    </>
  );

  const emptyState = (
    <div className="flex flex-col items-center justify-center py-16 md:py-20 px-6 text-center">
      <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-panel-raised text-panel-dim ring-1 ring-panel-line">
        <ShieldCheck className="h-6 w-6" />
      </span>
      <p className="font-display text-[17px] font-bold text-brand-cream">No hay solicitudes</p>
      <p className="mt-1 text-sm text-panel-muted">Cuando alguien solicite descargar un archivo, aparecerá aquí.</p>
    </div>
  );

  return (
    <>
      <PanelNavbar title="Permisos de Descarga" />

      <div className="px-4 pt-8 pb-24 md:px-10 md:py-10 max-w-[1280px] mx-auto w-full">
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-end gap-4 mb-6">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-brand-cream">Solicitudes de Descarga</h2>
            <p className="mt-1 max-w-[560px] text-sm text-panel-muted">Aprueba o rechaza las solicitudes de los usuarios para descargar archivos de la biblioteca.</p>
          </div>
          <div className="flex w-full md:w-auto bg-panel-surface p-1 rounded-xl shadow-card" role="group" aria-label="Filtrar solicitudes">
            <button onClick={() => setFilter('pending')} className={`flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-colors duration-150 ${filter === 'pending' ? 'bg-panel-raised text-brand-cream ring-1 ring-panel-line2' : 'text-panel-muted hover:text-brand-cream'}`}>
              Pendientes
              {pendingCount > 0 && <span className="min-w-[20px] rounded-full bg-state-warn/15 px-1.5 py-0.5 text-[11px] font-bold leading-none text-state-warn tabular-nums">{pendingCount}</span>}
            </button>
            <button onClick={() => setFilter('all')} className={`flex-1 md:flex-none px-4 py-2 text-sm font-medium rounded-lg transition-colors duration-150 ${filter === 'all' ? 'bg-panel-raised text-brand-cream ring-1 ring-panel-line2' : 'text-panel-muted hover:text-brand-cream'}`}>Todas</button>
          </div>
        </div>

        {/* Celular: tarjetas */}
        <div className="md:hidden space-y-3">
          {loading ? (
            [1, 2, 3].map(i => <div key={i} className="h-36 rounded-2xl bg-panel-surface shadow-card animate-pulse" />)
          ) : filtered.length === 0 ? (
            <div className="panel-card">{emptyState}</div>
          ) : (
            filtered.map(request => (
              <div key={request.id} className="panel-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-display text-[16px] font-bold text-brand-cream truncate">{request.user?.first_name} {request.user?.last_name}</p>
                    <p className="text-[12.5px] text-panel-dim">{ROLE_LABELS[request.user?.role || ''] || request.user?.role}</p>
                  </div>
                  <div className="shrink-0">{statusBadge(request.status)}</div>
                </div>
                <div className="mt-3">{fileLink(request)}</div>
                <p className="mt-3 text-[12.5px] text-panel-muted tabular-nums">{formatDateTimeMDY(request.requested_at)}</p>
                {request.status === 'pending' && (
                  <div className="mt-3 pt-3 border-t border-panel-line flex items-center gap-2">
                    {actionButtons(request, true)}
                  </div>
                )}
              </div>
            ))
          )}
        </div>

        {/* Computadora: tabla */}
        <div className="hidden md:block bg-panel-surface rounded-2xl shadow-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[860px]">
              <thead>
                <tr className="border-b border-panel-line2">
                  <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted">Usuario</th>
                  <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted">Archivo</th>
                  <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted">Fecha</th>
                  <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted">Estado</th>
                  <th className="px-6 py-3.5 text-[13px] font-medium text-panel-muted text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  [1, 2, 3].map(i => (
                    <tr key={i} className="animate-pulse border-b border-panel-line">
                      <td colSpan={5} className="px-6 py-4"><div className="h-6 bg-white/[0.04] rounded-md"></div></td>
                    </tr>
                  ))
                ) : filtered.length === 0 ? (
                  <tr><td colSpan={5}>{emptyState}</td></tr>
                ) : (
                  filtered.map(request => (
                    <tr key={request.id} className="border-b border-panel-line last:border-0 hover:bg-white/[0.025] transition-colors">
                      <td className="px-6 py-4">
                        <p className="text-brand-cream font-semibold whitespace-nowrap">{request.user?.first_name} {request.user?.last_name}</p>
                        <p className="text-xs text-panel-dim whitespace-nowrap">{ROLE_LABELS[request.user?.role || ''] || request.user?.role}</p>
                      </td>
                      <td className="px-6 py-4 max-w-[300px]">{fileLink(request)}</td>
                      <td className="px-6 py-4 text-sm text-brand-cream/85 tabular-nums whitespace-nowrap">{formatDateTimeMDY(request.requested_at)}</td>
                      <td className="px-6 py-4">{statusBadge(request.status)}</td>
                      <td className="px-6 py-4 text-right">
                        {request.status === 'pending' ? (
                          <div className="flex items-center justify-end gap-2 whitespace-nowrap">
                            {actionButtons(request)}
                          </div>
                        ) : (
                          <span className="text-sm text-panel-dim" aria-label="Sin acciones">—</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
