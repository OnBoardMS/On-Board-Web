// components/chat/NewChatModal.tsx
'use client';
import PreviewImage from "@/components/PreviewImage";
import { useState, useEffect, useMemo, useRef } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
import { usePanelT } from '@/hooks/usePanelT';
import { createClient } from '@/utils/supabase/client';
import { startDirectChat } from './hooks/useChatActions';

type Profile = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  full_name: string | null;
  avatar_url: string | null;
  role: string | null;
};

// Diccionario para ordenar jerárquicamente (menor número = más arriba)
const ROLE_WEIGHTS: Record<string, number> = {
  admin: 1,
  supervisor: 2,
  designer: 3,
  community: 4,
};

export function NewChatModal({ 
  currentUserId, 
  onClose, 
  onCreated 
}: { 
  currentUserId: string; 
  onClose: () => void; 
  onCreated: (conversationId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [creatingFor, setCreatingFor] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const { t } = usePanelT();
  const M = t.messenger;
  const supabase = useMemo(() => createClient(), []);

  // En computadora el buscador queda listo para escribir; en celular el teclado se abre al tocarlo
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (window.matchMedia('(hover: none) and (pointer: coarse)').matches) return;
    searchRef.current?.focus();
  }, []);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true);
      
      let supabaseQuery = supabase
        .from('profiles')
        .select('id, first_name, last_name, full_name, avatar_url, role')
        .neq('id', currentUserId); // No mostrarme a mí mismo

      // Si hay búsqueda, filtramos por nombre, apellido o nombre completo
      if (query.trim()) {
        supabaseQuery = supabaseQuery.or(`first_name.ilike.%${query}%,last_name.ilike.%${query}%,full_name.ilike.%${query}%`);
      }

      const { data, error } = await supabaseQuery;

      if (!error && data) {
        // Ordenar por jerarquía de roles
        const sortedUsers = (data as Profile[]).sort((a, b) => {
          // Si por alguna razón un rol no está en el diccionario, va al final (peso 99)
          const weightA = ROLE_WEIGHTS[a.role || ''] || 99;
          const weightB = ROLE_WEIGHTS[b.role || ''] || 99;
          return weightA - weightB;
        });
        setUsers(sortedUsers);
      }
      setLoading(false);
    }, query ? 300 : 0);

    return () => clearTimeout(timer);
  }, [query, currentUserId, supabase]);

  const handlePickUser = async (otherUserId: string) => {
    setCreatingFor(otherUserId);
    setCreateError(null);
    try {
      const convId = await startDirectChat(currentUserId, otherUserId);
      onCreated(convId);
    } catch (error) {
      console.error('Error al crear chat:', error);
      setCreateError(M.createError);
    } finally {
      setCreatingFor(null);
    }
  };

  return (
    <div className="panel-overlay chat-viewport z-[100] bottom-auto top-[var(--vv-top,0px)] h-[var(--vv-height,100dvh)] overscroll-none">
      <div 
        className="panel-modal w-full max-w-md flex flex-col max-h-full sm:max-h-[80vh] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4">
          <h3 className="font-display text-xl font-bold tracking-[-0.01em] text-brand-cream">{M.newChat}</h3>
          <button onClick={onClose} aria-label={t.common.close} className="panel-icon-btn">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Buscador */}
        <div className="px-5 pb-4 border-b border-panel-line">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
            <input
              type="text"
              ref={searchRef}
              placeholder={M.searchByName}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="panel-input py-2.5 pl-10 pr-10"
            />
            {loading && (
              <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-400 animate-spin" />
            )}
          </div>
        </div>

        {createError && (
          <p className="mx-5 mt-3 text-sm text-state-danger bg-state-danger/10 rounded-xl px-4 py-2.5">{createError}</p>
        )}

        {/* Lista de usuarios */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2">
          {users.length === 0 && loading ? (
            <ul className="space-y-1" aria-hidden="true">
              {[0, 1, 2, 3].map((i) => (
                <li key={i} className="flex items-center gap-3 p-2.5">
                  <div className="h-11 w-11 rounded-full bg-white/[0.06] animate-pulse shrink-0" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-2/5 rounded bg-white/[0.06] animate-pulse" />
                    <div className="h-2.5 w-1/4 rounded bg-white/[0.04] animate-pulse" />
                  </div>
                </li>
              ))}
            </ul>
          ) : users.length === 0 ? (
            <p className="p-6 text-center text-sm text-panel-dim">{M.noUsersFound}</p>
          ) : (
            <ul className="space-y-1">
              {users.map((user) => {
                // Nombre a mostrar (First + Last, o full_name de respaldo)
                const displayName = user.first_name 
                  ? `${user.first_name} ${user.last_name || ''}`.trim() 
                  : user.full_name || M.unnamed;
                
                // Si el rol no coincide con el diccionario, mostramos el texto tal cual o un fallback
                const roleLabel = user.role ? ((t.roles as Record<string, string>)[user.role] || user.role) : M.teamMember;
                
                // Generar iniciales si no tiene foto
                const initials = displayName.substring(0, 2).toUpperCase();

                return (
                  <li key={user.id}>
                    <button
                      onClick={() => handlePickUser(user.id)}
                      disabled={creatingFor !== null}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-white/[0.05] transition-colors text-left disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60"
                    >
                      {/* Avatar */}
                      {user.avatar_url ? (
                        <PreviewImage
                          src={user.avatar_url}
                          alt={displayName}
                          className="h-11 w-11 rounded-full object-cover ring-1 ring-panel-line2 shrink-0"
                        />
                      ) : (
                        <div className="h-11 w-11 rounded-full bg-blue-500/15 text-blue-400 font-display font-bold text-sm flex items-center justify-center ring-1 ring-blue-400/25 shrink-0">
                          {initials}
                        </div>
                      )}

                      {/* Info de WhatsApp (Nombre y Rol) */}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-brand-cream truncate">
                          {displayName}
                        </p>
                        <p className="text-xs text-panel-muted truncate mt-0.5">
                          {roleLabel}
                        </p>
                      </div>

                      {/* Spinner si se está creando el chat con este usuario */}
                      {creatingFor === user.id && (
                        <Loader2 className="h-4 w-4 text-blue-400 animate-spin" />
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}