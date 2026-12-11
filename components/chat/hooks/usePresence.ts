'use client';
import { useEffect, useState, useMemo, useRef } from 'react';
import { createClient } from '@/utils/supabase/client';

export function usePresence(currentUserId: string | null) {
  const [onlineUsers, setOnlineUsers] = useState<Record<string, boolean>>({});
  const supabase = useMemo(() => createClient(), []);
  const channelRef = useRef<any>(null);

  useEffect(() => {
    if (!currentUserId) return;

    let isMounted = true;

    if (channelRef.current) return;

    const channelName = `global-presence-${currentUserId}-${Math.random().toString(36).substring(7)}`;
    
    const channel = supabase.channel(channelName, {
      config: { presence: { key: currentUserId } },
    });

    channel.on('presence', { event: 'sync' }, () => {
      if (!isMounted) return;
      const state = channel.presenceState();
      const map: Record<string, boolean> = {};
      Object.keys(state).forEach((uid) => {
        map[uid] = true;
      });
      setOnlineUsers(map);
    });

    channel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await channel.track({ user_id: currentUserId, online_at: new Date().toISOString() });
      }
    });
    
    channelRef.current = channel;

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
      if (channelRef.current) {
        const canalAEliminar = channelRef.current;
        channelRef.current = null;
        setTimeout(() => {
          supabase.removeChannel(canalAEliminar);
        }, 100);
      }
    };
  }, [currentUserId, supabase]);

  return onlineUsers;
}