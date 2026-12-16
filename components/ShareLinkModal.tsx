// components/ShareLinkModal.tsx
"use client";

import { useState, useEffect, useMemo } from "react";
import { X, Link2, Copy, Check, Trash2, Loader2, Clock } from "lucide-react";
import { createClient } from "@/utils/supabase/client";

const EXPIRATION_OPTIONS = [
  { label: '1 hora', hours: 1 },
  { label: '6 horas', hours: 6 },
  { label: '24 horas', hours: 24 },
  { label: '7 días', hours: 24 * 7 },
  { label: '30 días', hours: 24 * 30 },
];

type SharedLink = {
  id: string; token: string; expires_at: string; created_at: string;
};

export function ShareLinkModal({
  targetType, targetId, targetName, onClose
}: {
  targetType: 'file' | 'folder';
  targetId: string;
  targetName: string;
  onClose: () => void;
}) {
  const supabase = useMemo(() => createClient(), []);
  const [links, setLinks] = useState<SharedLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [selectedHours, setSelectedHours] = useState(24);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const fetchLinks = async () => {
    const { data } = await supabase
      .from('shared_links')
      .select('*')
      .eq('target_type', targetType)
      .eq('target_id', targetId)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false });
    if (data) setLinks(data as SharedLink[]);
    setLoading(false);
  };

  useEffect(() => { fetchLinks(); }, []);

  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = ''; };
  }, []);

  const createLink = async () => {
    setCreating(true);
    const token = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, '0')).join('');
    const expiresAt = new Date(Date.now() + selectedHours * 60 * 60 * 1000).toISOString();
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from('shared_links').insert({
      token, target_type: targetType, target_id: targetId,
      expires_at: expiresAt, created_by: user?.id,
    });
    if (!error) await fetchLinks();
    setCreating(false);
  };

  const copyLink = (token: string) => {
    const url = `${window.location.origin}/shared/${token}`;
    navigator.clipboard.writeText(url);
    setCopiedId(token);
    setToast('Enlace copiado al portapapeles');
    setTimeout(() => { setCopiedId(null); setToast(null); }, 2000);
  };

  const deleteLink = async (id: string) => {
    await supabase.from('shared_links').delete().eq('id', id);
    fetchLinks();
  };

  const formatExpiration = (iso: string) => {
    const ms = new Date(iso).getTime() - Date.now();
    const hours = Math.floor(ms / (1000 * 60 * 60));
    if (hours < 1) return `${Math.max(1, Math.floor(ms / (1000 * 60)))} min`;
    if (hours < 24) return `${hours} h`;
    return `${Math.floor(hours / 24)} d`;
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-[#19212f] w-full max-w-md rounded-3xl border border-white/10 shadow-2xl p-6 max-h-[90vh] overflow-y-auto overflow-x-hidden animate-in zoom-in-95"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-bold text-brand-cream flex items-center gap-2">
            <Link2 className="h-5 w-5 text-blue-400" /> Compartir
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-white"><X className="h-5 w-5" /></button>
        </div>

        <div className="bg-[#070a12] rounded-xl p-3 mb-4 border border-white/5">
          <p className="text-xs text-gray-500">{targetType === 'file' ? 'Archivo' : 'Carpeta'}</p>
          <p className="text-brand-cream font-medium truncate">{targetName}</p>
        </div>

        <div className="mb-6">
          <label className="block text-sm text-gray-400 mb-2">Duración del enlace</label>
          <div className="grid grid-cols-3 gap-2">
            {EXPIRATION_OPTIONS.map(opt => (
              <button
                key={opt.hours}
                type="button"
                onClick={() => setSelectedHours(opt.hours)}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors ${
                  selectedHours === opt.hours
                    ? 'bg-blue-600 text-white'
                    : 'bg-white/5 text-gray-400 hover:bg-white/10'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          <button
            onClick={createLink}
            disabled={creating}
            className="w-full mt-3 py-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-medium transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            {creating ? 'Creando enlace...' : 'Crear enlace'}
          </button>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-gray-400 mb-2">Enlaces activos</h4>
          {loading ? (
            <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 text-gray-500 animate-spin" /></div>
          ) : links.length === 0 ? (
            <p className="text-center text-xs text-gray-500 py-4">No hay enlaces activos.</p>
          ) : (
            <div className="space-y-2">
              {links.map(link => (
                <div key={link.id} className="bg-[#070a12] rounded-lg p-3 border border-white/5 flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-brand-cream font-mono truncate">/shared/{link.token}</p>
                    <p className="text-[10px] text-gray-500 flex items-center gap-1 mt-1">
                      <Clock className="h-2.5 w-2.5" /> Expira en {formatExpiration(link.expires_at)}
                    </p>
                  </div>
                  <button
                    onClick={() => copyLink(link.token)}
                    className="p-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-400 rounded-lg transition-colors"
                    title="Copiar enlace"
                  >
                    {copiedId === link.token ? <Check className="h-4 w-4 text-green-400" /> : <Copy className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => deleteLink(link.id)}
                    className="p-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 rounded-lg transition-colors"
                    title="Eliminar enlace"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {toast && (
          <div className="mt-4 text-center text-xs text-green-400 bg-green-500/10 py-2 rounded-lg">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}