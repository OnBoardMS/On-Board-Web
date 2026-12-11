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

    // 👇 Canal GLOBAL para que todos los usuarios se conecten al mismo lugar
    const channel = supabase.channel('global-presence', {
      config: { presence: { key: currentUserId } },
    });

    channel.on('presence', { event: 'sync' }, () => {
      if (!isMounted) return;
      const state = channel.presenceState();
      
      // 👇 RADAR: Ver en consola quién está online
      console.log("🟢 Usuarios en línea:", Object.keys(state));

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
    const interval = setInterval(updateLastSeen, 30_000); // Cada 30s

    return () => {
      isMounted = false;
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [currentUserId, supabase]);

  return onlineUsers;
}