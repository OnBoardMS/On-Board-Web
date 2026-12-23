'use client';
import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { createClient } from '@/utils/supabase/client';

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  created_at: string;
};

export function useMessages(conversationId: string | null, currentUserId: string) {
  const [messages, setMessages] = useState<Message[]>([]);
  // Empieza "cargando" para no mostrar un instante el aviso de chat vacío antes de traer los mensajes
  const [loading, setLoading] = useState(Boolean(conversationId));
  const supabase = useMemo(() => createClient(), []);
  const channelRef = useRef<any>(null);

  const fetchMessages = useCallback(async () => {
    if (!conversationId) return;
    setLoading(true);
    
    const { data: part } = await supabase
      .from('conversation_participants')
      .select('cleared_at')
      .eq('conversation_id', conversationId)
      .eq('user_id', currentUserId)
      .single();

    const clearedAt = part?.cleared_at;

    let query = supabase
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true })
      .limit(50);

    if (clearedAt) {
      query = query.gt('created_at', clearedAt);
    }

    const { data, error } = await query;

    if (!error && data) {
      setMessages(data as Message[]);
    }
    setLoading(false);
  }, [conversationId, supabase, currentUserId]);

  const addOptimisticMessage = useCallback((newMsg: Message) => {
    setMessages((prev) => [...prev, newMsg]);
  }, []);

  // Quita el mensaje de la pantalla si falla el envío
  const removeOptimisticMessage = useCallback((id: string) => {
    setMessages((prev) => prev.filter(m => m.id !== id));
  }, []);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  useEffect(() => {
    if (!conversationId) return;

    if (channelRef.current) {
      supabase.removeChannel(channelRef.current);
    }

    const channelName = `chat_room_${conversationId}_${Date.now()}`;
    const channel = supabase.channel(channelName);

    channel.on(
      'postgres_changes',
      { event: 'INSERT', schema: 'public', table: 'messages' },
      (payload) => {
        const newMessage = payload.new as Message;
        if (newMessage.conversation_id !== conversationId) return;

        setMessages((prev) => {
          const filtered = prev.filter(m => m.id !== newMessage.id && !m.id.startsWith('temp-'));
          return Array.from(new Set([...filtered, newMessage]));
        });
      }
    );

    channel.subscribe();
    channelRef.current = channel;

    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, supabase]);

  return { messages, loading, refetch: fetchMessages, addOptimisticMessage, removeOptimisticMessage };
}