// components/ShareLinkModal.tsx
"use client";

import { useState, useEffect, useMemo } from "react";
import { X, Link2, Copy, Check, Trash2, Loader2, Clock } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { usePanelT } from "@/hooks/usePanelT";

const EXPIRATION_OPTIONS = [
  { label: 'hour1', hours: 1 },
  { label: 'hours6', hours: 6 },
  { label: 'hours24', hours: 24 },
  { label: 'days7', hours: 24 * 7 },
  { label: 'days30', hours: 24 * 30 },
] as const;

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
  const { t } = usePanelT();
  const S = t.share;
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
    setToast(S.copied);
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
      className="panel-overlay z-[70]"
      onClick={onClose}
    >
      <div
        className="panel-modal w-full max-w-md p-6 max-h-[90vh] overflow-y-auto overflow-x-hidden"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-xl font-display font-bold tracking-[-0.01em] text-brand-cream flex items-center gap-2">
            <Link2 className="h-5 w-5 text-blue-400" /> {S.title}
          </h3>
          <button onClick={onClose} aria-label={t.common.close} className="panel-icon-btn"><X className="h-5 w-5" /></button>
        </div>

        <div className="bg-panel-bg/60 rounded-xl p-3.5 mb-5 ring-1 ring-panel-line">
          <p className="text-xs text-panel-dim">{targetType === 'file' ? S.file : S.folder}</p>
          <p className="text-brand-cream font-medium truncate">{targetName}</p>
        </div>

        <div className="mb-6">
          <label className="panel-label">{S.duration}</label>
          <div className="grid grid-cols-3 gap-2">
            {EXPIRATION_OPTIONS.map(opt => (
              <button
                key={opt.hours}
                type="button"
                onClick={() => setSelectedHours(opt.hours)}
                className={`px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  selectedHours === opt.hours
                    ? 'bg-blue-500 text-white shadow-cta'
                    : 'bg-panel-bg/60 text-panel-muted ring-1 ring-panel-line hover:text-brand-cream'
                }`}
              >
                {S[opt.label]}
              </button>
            ))}
          </div>
          <button
            onClick={createLink}
            disabled={creating}
            className="panel-btn-primary w-full mt-3 py-3"
          >
            {creating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Link2 className="h-4 w-4" />}
            {creating ? S.creatingLink : S.createLink}
          </button>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-brand-cream mb-2.5">{S.activeLinks}</h4>
          {loading ? (
            <div className="flex justify-center py-4"><Loader2 className="h-5 w-5 text-blue-400 animate-spin" /></div>
          ) : links.length === 0 ? (
            <p className="text-center text-xs text-panel-dim py-4">{S.noLinks}</p>
          ) : (
            <div className="space-y-2">
              {links.map(link => (
                <div key={link.id} className="bg-panel-bg/60 rounded-xl p-3 ring-1 ring-panel-line flex items-center gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-brand-cream font-mono truncate">/shared/{link.token}</p>
                    <p className="text-[11px] text-panel-dim flex items-center gap-1 mt-1">
                      <Clock className="h-2.5 w-2.5" /> {S.expiresIn} {formatExpiration(link.expires_at)}
                    </p>
                  </div>
                  <button
                    onClick={() => copyLink(link.token)}
                    aria-label={S.copyLink} className="p-2 bg-blue-500/15 hover:bg-blue-500/25 text-blue-400 rounded-lg transition-colors"
                    title={S.copyLink}
                  >
                    {copiedId === link.token ? <Check className="h-4 w-4 text-state-ok" /> : <Copy className="h-4 w-4" />}
                  </button>
                  <button
                    onClick={() => deleteLink(link.id)}
                    aria-label={S.deleteLink} className="p-2 bg-state-danger/[0.12] hover:bg-state-danger/20 text-state-danger rounded-lg transition-colors"
                    title={S.deleteLink}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {toast && (
          <div className="mt-4 text-center text-xs font-medium text-state-ok bg-state-ok/10 py-2 rounded-lg">
            {toast}
          </div>
        )}
      </div>
    </div>
  );
}