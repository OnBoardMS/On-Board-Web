// components/SessionProvider.tsx
"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { createClient } from "@/utils/supabase/client";
import { sameProfileIgnoringPresence } from "@/utils/profileDiff";

type SessionContextType = {
  user: any;
  profile: any;
  loading: boolean;
  /** Vuelve a leer tu perfil de la base. Llámalo después de guardar cambios en tu perfil. */
  refreshProfile: () => Promise<void>;
};

const SessionContext = createContext<SessionContextType>({
  user: null,
  profile: null,
  loading: true,
  refreshProfile: async () => {},
});

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const supabase = useMemo(() => createClient(), []);

  // Siempre apunta al perfil actual (para comparar dentro de los callbacks de Realtime)
  const profileRef = useRef<any>(null);
  profileRef.current = profile;

  const loadProfile = useCallback(async (userId: string) => {
    const { data } = await supabase.from("profiles").select("*").eq("id", userId).single();
    if (data) setProfile(data);
  }, [supabase]);

  const refreshProfile = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) await loadProfile(user.id);
  }, [supabase, loadProfile]);

  useEffect(() => {
    let isMounted = true;

    const fetchSession = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user && isMounted) {
        setUser(user);
        await loadProfile(user.id);
      }
      if (isMounted) setLoading(false);
    };

    fetchSession();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser(session.user);
        // No hacer consultas con await dentro de este callback (puede bloquear supabase-js)
        setTimeout(() => { if (isMounted) loadProfile(session.user.id); }, 0);
      } else {
        setUser(null);
        setProfile(null);
      }
    });

    return () => {
      isMounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [supabase, loadProfile]);

  // 🛡️ REALTIME: detecta cambios del perfil actual (rol, nombre, foto) o su eliminación.
  // Requiere que `profiles` esté en la publicación supabase_realtime.
  useEffect(() => {
    if (!user?.id) return;

    const channel = supabase
      .channel(`session-watch-${user.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'profiles', filter: `id=eq.${user.id}` },
        (payload) => {
          const next = payload.new as any;
          const current = profileRef.current;
          if (!current) return;

          // Cambió el rol: recarga para aplicar los nuevos permisos
          // (se compara contra el perfil actual: `payload.old` solo trae el id)
          if (next.role !== current.role) {
            window.location.reload();
            return;
          }
          // Si solo cambió "last_seen_at" (latido), no se re-renderiza nada
          if (sameProfileIgnoringPresence(current, next)) return;
          setProfile(next);
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'profiles', filter: `id=eq.${user.id}` },
        async () => {
          await supabase.auth.signOut();
          window.location.href = '/panel/login';
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [user?.id, supabase]);

  const value = useMemo(
    () => ({ user, profile, loading, refreshProfile }),
    [user, profile, loading, refreshProfile]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export const useSession = () => useContext(SessionContext);