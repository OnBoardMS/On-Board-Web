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

    // 👇 FK EXPLÍCITO para desambiguar: user_id (no resolved_by)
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
      console.error('❌ Error cargando solicitudes:', error);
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

  const statusBadge = (status: string) => {
    switch (status) {
      case 'pending': return <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-yellow-500/10 text-yellow-400 border border-yellow-500/20"><Clock className="h-3 w-3" /> Pendiente</span>;
      case 'approved': return <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20"><CheckCircle2 className="h-3 w-3" /> Aprobada</span>;
      case 'rejected': return <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-red-500/10 text-red-400 border border-red-500/20"><XCircle className="h-3 w-3" /> Rechazada</span>;
      case 'used': return <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-blue-500/10 text-blue-400 border border-blue-500/20"><CheckCircle2 className="h-3 w-3" /> Usada</span>;
      default: return null;
    }
  };

  return (
    <>
      <PanelNavbar title="Permisos de Descarga" />
      
      <div className="p-8 max-w-[1400px] mx-auto w-full">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div>
            <h2 className="text-xl font-bold text-brand-cream mb-2">Solicitudes de Descarga</h2>
            <p className="text-gray-400 text-sm">Aprueba o rechaza las solicitudes de los usuarios para descargar archivos de la biblioteca.</p>
          </div>
          <div className="flex bg-[#19212f] p-1.5 rounded-xl border border-white/5">
            <button onClick={() => setFilter('pending')} className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${filter === 'pending' ? 'bg-white/10 text-brand-cream' : 'text-gray-400 hover:text-white'}`}>
              Pendientes {requests.filter(r => r.status === 'pending').length > 0 && `(${requests.filter(r => r.status === 'pending').length})`}
            </button>
            <button onClick={() => setFilter('all')} className={`px-4 py-2 text-sm font-medium rounded-lg transition-colors ${filter === 'all' ? 'bg-white/10 text-brand-cream' : 'text-gray-400 hover:text-white'}`}>Todas</button>
          </div>
        </div>

        <div className="bg-[#19212f] rounded-3xl border border-white/5 shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px]">
              <thead>
                <tr className="border-b border-white/5 bg-[#0f1520]">
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Usuario</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Rango</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Archivo</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Fecha</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400">Estado</th>
                  <th className="px-6 py-4 text-sm font-medium text-gray-400 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} className="text-center py-20"><Loader2 className="w-8 h-8 text-blue-500 animate-spin mx-auto" /></td></tr>
                ) : filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6}>
                      <div className="flex flex-col items-center justify-center py-20 text-gray-400">
                        <ShieldCheck className="h-12 w-12 mb-4 text-gray-600" />
                        <p className="text-lg font-medium text-brand-cream">No hay solicitudes</p>
                        <p className="text-sm">Cuando alguien solicite descargar un archivo, aparecerá aquí.</p>
                      </div>
                    </td>
                  </tr>
                ) : (
                  filtered.map(request => (
                    <tr key={request.id} className="border-b border-white/5 hover:bg-white/[0.02] transition-colors">
                      <td className="px-6 py-4">
                        <p className="text-brand-cream font-medium">{request.user?.first_name} {request.user?.last_name}</p>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-300">
                        {ROLE_LABELS[request.user?.role || ''] || request.user?.role}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-blue-400 shrink-0" />
                          <div>
                            <Link
                              href={`/panel/library${request.file?.folder_id ? `?folder=${request.file.folder_id}` : ''}`}
                              className="text-brand-cream text-sm font-medium hover:text-blue-400 transition-colors flex items-center gap-1"
                            >
                              {request.file?.name}
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                            {request.file?.folder && (
                              <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
                                <Folder className="h-3 w-3" /> {request.file.folder.name}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-300">{formatDateTimeMDY(request.requested_at)}</td>
                      <td className="px-6 py-4">{statusBadge(request.status)}</td>
                      <td className="px-6 py-4 text-right">
                        {request.status === 'pending' && (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleApprove(request)}
                              disabled={processing === request.id}
                              className="px-3 py-1.5 bg-green-500/10 text-green-400 hover:bg-green-500/20 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 flex items-center gap-1"
                            >
                              {processing === request.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <CheckCircle2 className="h-3 w-3" />}
                              Aprobar
                            </button>
                            <button
                              onClick={() => handleReject(request)}
                              disabled={processing === request.id}
                              className="px-3 py-1.5 bg-red-500/10 text-red-400 hover:bg-red-500/20 rounded-lg text-xs font-medium transition-colors disabled:opacity-50 flex items-center gap-1"
                            >
                              {processing === request.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <XCircle className="h-3 w-3" />}
                              Rechazar
                            </button>
                          </div>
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