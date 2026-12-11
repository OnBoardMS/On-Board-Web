// components/SessionProvider.tsx
'use client';
import { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { createClient } from '@/utils/supabase/client';

type SessionContextType = {
  user: any;
  profile: any;
  loading: boolean;
};

const SessionContext = createContext<SessionContextType>({ user: null, profile: null, loading: true });

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    let isMounted = true;

    const fetchSession = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user && isMounted) {
        setUser(user);
        const { data } = await supabase.from("profiles").select("*").eq("id", user.id).single();
        if (data && isMounted) setProfile(data);
      }
      if (isMounted) setLoading(false);
    };

    fetchSession();

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        setUser(session.user);
        const { data } = await supabase.from("profiles").select("*").eq("id", session.user.id).single();
        setProfile(data);
      } else {
        setUser(null);
        setProfile(null);
      }
    });

    return () => {
      isMounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [supabase]);

  return (
    <SessionContext.Provider value={{ user, profile, loading }}>
      {children}
    </SessionContext.Provider>
  );
}

export const useSession = () => useContext(SessionContext);