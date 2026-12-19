// components/chat/NewChatModal.tsx
'use client';
import { useState, useEffect, useMemo } from 'react';
import { Search, X, Loader2 } from 'lucide-react';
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

// Diccionario para traducir los roles a un texto amigable
const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrador',
  supervisor: 'Supervisor',
  designer: 'Diseñador',
  community: 'Community Manager',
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
  const [loading, setLoading] = useState(false);
  const [creatingFor, setCreatingFor] = useState<string | null>(null);
  const [createError, setCreateError] = useState<string | null>(null);
  const supabase = useMemo(() => createClient(), []);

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
    }, 300);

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
      setCreateError('Hubo un error al crear el chat. Inténtalo de nuevo.');
    } finally {
      setCreatingFor(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div 
        className="w-full max-w-md rounded-2xl bg-[#19212f] border border-white/10 shadow-2xl flex flex-col max-h-[80vh] animate-in fade-in zoom-in-95"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-white/5">
          <h3 className="text-lg font-bold text-brand-cream">Nuevo chat</h3>
          <button onClick={onClose} className="p-1 rounded-full hover:bg-white/10 text-gray-400 transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Buscador */}
        <div className="p-4 border-b border-white/5">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
            <input
              type="text"
              autoFocus
              placeholder="Buscar por nombre..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="w-full rounded-xl bg-[#070a12] border border-white/10 py-2.5 pl-9 pr-4 text-sm text-brand-cream outline-none focus:border-blue-500 transition-all"
            />
            {loading && (
              <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-500 animate-spin" />
            )}
          </div>
        </div>

        {createError && (
          <p className="mx-4 mt-3 text-sm text-red-400 bg-red-500/10 rounded-xl px-4 py-2">{createError}</p>
        )}

        {/* Lista de usuarios */}
        <div className="flex-1 overflow-y-auto p-2">
          {users.length === 0 && !loading ? (
            <p className="p-4 text-center text-sm text-gray-500">No se encontraron usuarios</p>
          ) : (
            <ul className="space-y-1">
              {users.map((user) => {
                // Nombre a mostrar (First + Last, o full_name de respaldo)
                const displayName = user.first_name 
                  ? `${user.first_name} ${user.last_name || ''}`.trim() 
                  : user.full_name || 'Usuario sin nombre';
                
                // Si el rol no coincide con el diccionario, mostramos el texto tal cual o un fallback
                const roleLabel = user.role ? (ROLE_LABELS[user.role] || user.role) : 'Miembro del equipo';
                
                // Generar iniciales si no tiene foto
                const initials = displayName.substring(0, 2).toUpperCase();

                return (
                  <li key={user.id}>
                    <button
                      onClick={() => handlePickUser(user.id)}
                      disabled={creatingFor !== null}
                      className="w-full flex items-center gap-3 p-2.5 rounded-xl hover:bg-white/5 transition-colors text-left disabled:opacity-50"
                    >
                      {/* Avatar */}
                      {user.avatar_url ? (
                        <img
                          src={user.avatar_url}
                          alt={displayName}
                          className="h-11 w-11 rounded-full object-cover border border-white/10 shrink-0"
                        />
                      ) : (
                        <div className="h-11 w-11 rounded-full bg-blue-500/20 text-blue-400 font-bold flex items-center justify-center border border-white/10 shrink-0">
                          {initials}
                        </div>
                      )}

                      {/* Info de WhatsApp (Nombre y Rol) */}
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-brand-cream truncate">
                          {displayName}
                        </p>
                        <p className="text-xs text-gray-400 truncate mt-0.5">
                          {roleLabel}
                        </p>
                      </div>

                      {/* Spinner si se está creando el chat con este usuario */}
                      {creatingFor === user.id && (
                        <Loader2 className="h-4 w-4 text-blue-500 animate-spin" />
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