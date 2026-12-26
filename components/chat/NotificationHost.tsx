// components/chat/NotificationHost.tsx
'use client';
import PreviewImage from "@/components/PreviewImage";
import { useEffect, useState, useMemo, useRef } from 'react';
import { createClient } from '@/utils/supabase/client';
import { X } from 'lucide-react';
import { usePanelT } from '@/hooks/usePanelT';
import { uid } from '@/utils/uid';

type Toast = { id: string; title: string; body: string; avatar: string; };

export function NotificationHost() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [userId, setUserId] = useState<string | null>(null);
  const supabase = useMemo(() => createClient(), []);
  const channelRef = useRef<any>(null);
  const { t } = usePanelT();
  // Texto de respaldo en un ref: cambiar de idioma no vuelve a abrir el canal
  const someoneRef = useRef(t.messenger.someone);
  someoneRef.current = t.messenger.someone;

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) setUserId(data.user.id);
    });
  }, [supabase]);

  useEffect(() => {
    if (!userId) return;

    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
    }

    const channelName = `toast-chat-${userId}-${Date.now()}`;
    const channel = supabase.channel(channelName);

    channel.on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages' },
      async (payload) => {
        const msg = payload.new as { sender_id: string; content: string };
        if (msg.sender_id === userId) return;

        // Buscamos los datos del remitente
        const { data: profile } = await supabase
          .from('profiles')
          .select('first_name, last_name, full_name, avatar_url')
          .eq('id', msg.sender_id)
          .single();

        const senderName = profile?.first_name 
          ? `${profile.first_name} ${profile.last_name || ''}`.trim() 
          : profile?.full_name || someoneRef.current;
        const senderAvatar = profile?.avatar_url || `https://ui-avatars.com/api/?name=${senderName}&background=random`;

        const newToast = {
          id: uid(),
          title: senderName,
          body: msg.content.slice(0, 80),
          avatar: senderAvatar,
        };

        setToasts((prev) => [...prev, newToast]);
        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== newToast.id));
        }, 4000);
      }
    );

    channel.subscribe();
    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, supabase]);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2">
      {toasts.map((toast) => (
        <div key={toast.id} className="flex w-80 items-start gap-3 rounded-2xl bg-panel-raised p-4 shadow-pop animate-pop-in origin-top-right">
          
          {/* Foto del usuario en lugar del icono genérico */}
          <PreviewImage
            src={toast.avatar}
            alt={toast.title} 
            className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-panel-line2" 
          />
          
          <div className="flex-1">
            <h4 className="text-sm font-semibold text-brand-cream">{toast.title}</h4>
            <p className="mt-0.5 line-clamp-2 text-[13px] text-panel-muted">{toast.body}</p>
          </div>
          
          <button onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))} aria-label={t.messenger.closeNotice} className="text-panel-dim hover:text-brand-cream mt-0.5 rounded-md">
            <X className="h-4 w-4" />
          </button>
        </div>
      ))}
    </div>
  );
}