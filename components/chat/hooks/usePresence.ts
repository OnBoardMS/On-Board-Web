// components/chat/hooks/usePresence.ts
'use client';
import { useEffect, useState, useMemo } from 'react';
import { createClient } from '@/utils/supabase/client';

export function usePresence(currentUserId: string | null) {
  const [onlineUsers, setOnlineUsers] = useState<Record<string, boolean>>({});
  const supabase = useMemo(() => createClient(), []);

  useEffect(() => {
    if (!currentUserId) return;
    let isMounted = true;

    const channelName = 'global-presence';

    // Limpiar canales previos con el mismo nombre
    try {
      supabase.getChannels().forEach((ch: any) => {
        if (ch.topic && ch.topic.includes(channelName)) {
          supabase.removeChannel(ch);
        }
      });
    } catch {}

    const channel = supabase.channel(channelName, {
      config: { presence: { key: currentUserId } },
    });

    const updateOnlineUsers = () => {
      if (!isMounted) return;
      const state = channel.presenceState();
      const map: Record<string, boolean> = {};
      Object.keys(state).forEach((uid) => { map[uid] = true; });
      setOnlineUsers(map);
    };

    channel
      .on('presence', { event: 'sync' }, updateOnlineUsers)
      .on('presence', { event: 'join' }, updateOnlineUsers)
      .on('presence', { event: 'leave' }, updateOnlineUsers)
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({ user_id: currentUserId, online_at: new Date().toISOString() });
          // Forzar actualización tras el track
          setTimeout(updateOnlineUsers, 300);
        }
      });

    const updateLastSeen = async () => {
      await supabase
        .from('profiles')
        .update({ last_seen_at: new Date().toISOString() })
        .eq('id', currentUserId);
    };

    updateLastSeen();
    const interval = setInterval(updateLastSeen, 30_000);

    return () => {
      isMounted = false;
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [currentUserId, supabase]);

  return onlineUsers;
}