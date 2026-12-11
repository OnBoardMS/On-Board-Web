// components/chat/ChatProviderWrapper.tsx
'use client';
import { useEffect, useState, useMemo } from 'react';
import { createClient } from '@/utils/supabase/client';
import { ChatProvider } from './ChatContext';

export function ChatProviderWrapper({ children }: { children: React.ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null);
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      setUserId(user?.id ?? null);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      setUserId(session?.user?.id ?? null);
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, [supabase]);

  // SIEMPRE envolvemos con el Provider, así los niños siempre tendrán acceso al contexto
  return (
    <ChatProvider currentUserId={userId}>
      {children}
    </ChatProvider>
  );
}