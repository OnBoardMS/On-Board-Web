// components/chat/ChatContext.tsx
'use client';
import { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { createClient } from '@/utils/supabase/client';
import { playNotificationSound, unlockAudio } from '@/utils/sound';
import { showBrowserNotification, ensureNotificationPermission } from '@/utils/notifications';
import { usePresence } from './hooks/usePresence';
import { usePanelT } from '@/hooks/usePanelT';
import { useResyncOnResume } from '@/hooks/useResyncOnResume';
import { pushWillNotify } from '@/utils/push';

export type InboxItem = {
  conversation_id: string;
  other_user_id: string;
  other_user_name: string | null;
  other_user_avatar: string | null;
  other_last_seen_at: string | null;
  last_message: string | null;
  last_message_at: string | null;
  last_message_sender: string | null;
  unread_count: number;
  is_blocked: boolean;
  other_is_blocked: boolean;
  is_cleared: boolean;
};

type ChatContextType = {
  inbox: InboxItem[];
  totalUnread: number;
  onlineUsers: Record<string, boolean>;
  activeId: string | null;
  setActiveId: (id: string | null) => void;
  refresh: () => Promise<void>;
  clearUnread: (convId: string) => void;
};

const ChatContext = createContext<ChatContextType | null>(null);

export function ChatProvider({ 
  children, 
  currentUserId 
}: { 
  children: React.ReactNode; 
  currentUserId: string | null;
}) {
  const [inbox, setInbox] = useState<InboxItem[]>([]);
  const [totalUnread, setTotalUnread] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  
  const supabase = useMemo(() => createClient(), []);
  const channelRef = useRef<any>(null);
  const onlineUsers = usePresence(currentUserId);
  const { t } = usePanelT();
  // Texto de respaldo en un ref: cambiar de idioma no vuelve a abrir el canal
  const someoneRef = useRef(t.messenger.someone);
  someoneRef.current = t.messenger.someone;

  const refresh = useCallback(async () => {
    if (!currentUserId) return;
    
    const [inboxRes, unreadRes] = await Promise.all([
      supabase.rpc('get_inbox', { uid: currentUserId }),
      supabase.rpc('get_total_unread', { uid: currentUserId }),
    ]);

    if (inboxRes.error) {
      console.error("Error al cargar el inbox:", inboxRes.error);
      return;
    }

    setInbox((inboxRes.data as InboxItem[]) || []);
    setTotalUnread((unreadRes.data as number) || 0);
  }, [currentUserId, supabase]);

  // Al volver a la página (o recuperar internet) se ponen al día la bandeja y el contador:
  // los mensajes que llegaron con la página congelada no avisaron en vivo
  useResyncOnResume(refresh, !!currentUserId);

  const clearUnread = useCallback((convId: string) => {
    setInbox(prev => prev.map(c => 
      c.conversation_id === convId ? { ...c, unread_count: 0 } : c
    ));
    setTotalUnread(prev => Math.max(0, prev - 1));
  }, []);

  useEffect(() => {
    const handleFirstClick = () => {
      unlockAudio();
      ensureNotificationPermission();
      window.removeEventListener('click', handleFirstClick);
    };
    window.addEventListener('click', handleFirstClick);
    return () => window.removeEventListener('click', handleFirstClick);
  }, []);

  useEffect(() => {
    if (!currentUserId) return;
    
    refresh();

    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
    }

    const channelName = `chat-global-${currentUserId}-${Date.now()}`;
    const channel = supabase.channel(channelName);

    channel.on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, async (payload) => {
        const msg = payload.new as { sender_id: string; content: string; conversation_id: string };
        
        if (msg.sender_id === currentUserId) return;

        // La bandeja y el contador se actualizan siempre (también estando en el chat)
        await refresh();

        // La notificación y el sonido, solo si no se está mirando el chat
        const isSameWindow = document.hasFocus() && window.location.pathname === '/panel/chat';
        if (isSameWindow) return;

        const { data: profile } = await supabase
          .from('profiles')
          .select('first_name, last_name, full_name, avatar_url')
          .eq('id', msg.sender_id)
          .single();

        const senderName = profile?.first_name 
          ? `${profile.first_name} ${profile.last_name || ''}`.trim() 
          : profile?.full_name || someoneRef.current;
          
        const senderAvatar = profile?.avatar_url || `https://ui-avatars.com/api/?name=${senderName}&background=random`;

        playNotificationSound();
        // Si este dispositivo ya recibe la notificación push del servidor, no se repite aquí
        if (await pushWillNotify()) return;
        showBrowserNotification({
          title: senderName,
          body: msg.content.slice(0, 100),
          icon: senderAvatar,
        });
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'conversation_participants' }, () => refresh())
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'conversations' }, () => refresh());

    // Si la conexión se cae y se recupera, ponerse al día con lo que llegó mientras tanto
    let subscribedOnce = false;
    channel.subscribe((status: string) => {
      if (status !== 'SUBSCRIBED') return;
      if (subscribedOnce) refresh();
      subscribedOnce = true;
    });
    channelRef.current = channel;

    return () => {
      if (channelRef.current) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [currentUserId, refresh, supabase]);

  return (
    <ChatContext.Provider value={{ inbox, totalUnread, onlineUsers, activeId, setActiveId, refresh, clearUnread }}>
      {children}
    </ChatContext.Provider>
  );
}

export const useChat = () => {
  const context = useContext(ChatContext);
  if (!context) throw new Error('useChat debe usarse dentro de un <ChatProvider>');
  return context;
};