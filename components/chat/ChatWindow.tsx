'use client';
import PreviewImage from "@/components/PreviewImage";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { usePanelT } from '@/hooks/usePanelT';
import { InboxItem, useChat } from './ChatContext';
import { useMessages } from './hooks/useMessages';
import { markAsRead } from './hooks/useChatActions';
import { formatLastSeen } from '@/utils/formatLastSeen';
import { createClient } from '@/utils/supabase/client';
import { MessageBubble } from './MessageBubble';
import { MessageInput } from './MessageInput';
import { ChatHeaderMenu } from './ChatHeaderMenu';

export function ChatWindow({ 
  conversation, 
  currentUserId,
  onBack
}: { 
  conversation: InboxItem; 
  currentUserId: string;
  onBack: () => void;
}) {
  const { messages, loading, addOptimisticMessage, removeOptimisticMessage, refetch } = useMessages(conversation.conversation_id, currentUserId);
  const { refresh, onlineUsers, clearUnread, setActiveId } = useChat();
  const { t, language } = usePanelT();
  const M = t.messenger;
  
  // Lista de mensajes: se baja al final moviendo solo esta lista (no la página entera)
  const listRef = useRef<HTMLDivElement>(null);
  const scrollToBottom = useCallback((smooth: boolean) => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  }, []);
  const isOnline = onlineUsers[conversation.other_user_id] || false;

  // "Visto por última vez" en vivo. El valor de la bandeja solo se recarga con mensajes nuevos,
  // así que aquí se lee el dato real del perfil al abrir el chat y cuando la persona se desconecta,
  // y se vuelve a dibujar cada 30 s para que el "hace X min" avance solo.
  const supabase = useMemo(() => createClient(), []);
  const otherUserId = conversation.other_user_id;
  const [lastSeenAt, setLastSeenAt] = useState<string | null>(conversation.other_last_seen_at);
  const [, setTick] = useState(0);

  const keepNewest = useCallback((value: string | null) => {
    if (!value) return;
    setLastSeenAt((prev) => (!prev || new Date(value) > new Date(prev) ? value : prev));
  }, []);

  const fetchLastSeen = useCallback(async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('last_seen_at')
      .eq('id', otherUserId)
      .maybeSingle();
    // Si falla, se queda el valor que ya había (el de la bandeja).
    if (!error && data) setLastSeenAt(data.last_seen_at ?? null);
  }, [supabase, otherUserId]);

  // Al cambiar de conversación: empezar con el dato de la bandeja y pedir el real.
  useEffect(() => {
    setLastSeenAt(conversation.other_last_seen_at);
    fetchLastSeen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [otherUserId]);

  // Si la bandeja trae un dato más nuevo, usarlo.
  useEffect(() => {
    keepNewest(conversation.other_last_seen_at);
  }, [conversation.other_last_seen_at, keepNewest]);

  // Al pasar de "En línea" a desconectado: la otra pestaña guarda su hora al cerrarse,
  // se espera un momento para que esa escritura llegue y se lee.
  const wasOnlineRef = useRef(isOnline);
  useEffect(() => {
    const wasOnline = wasOnlineRef.current;
    wasOnlineRef.current = isOnline;
    if (!wasOnline || isOnline) return;
    const t = setTimeout(fetchLastSeen, 2000);
    return () => clearTimeout(t);
  }, [isOnline, fetchLastSeen]);

  // Mientras está desconectado, refrescar el texto relativo cada 30 s.
  useEffect(() => {
    if (isOnline) return;
    const id = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(id);
  }, [isOnline]);

  useEffect(() => {
    markAsRead(conversation.conversation_id, currentUserId)
      .then(() => refresh())
      .catch(console.error);
  }, [conversation.conversation_id, currentUserId, messages.length, refresh]);

  useEffect(() => {
    const timer = setTimeout(() => scrollToBottom(true), 100);
    return () => clearTimeout(timer);
  }, [messages, scrollToBottom]);

  // Al abrir o cerrar el teclado del celular la lista cambia de alto (con animación):
  // si se estaba viendo el final, mantener a la vista el último mensaje en cada paso
  useEffect(() => {
    const el = listRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    let lastHeight = el.clientHeight;
    let atBottom = true;
    const onScroll = () => { atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80; };
    const ro = new ResizeObserver(() => {
      if (el.clientHeight !== lastHeight && atBottom) el.scrollTop = el.scrollHeight;
      lastHeight = el.clientHeight;
    });
    el.addEventListener('scroll', onScroll, { passive: true });
    ro.observe(el);
    return () => { ro.disconnect(); el.removeEventListener('scroll', onScroll); };
  }, []);

  const handleInputFocus = () => {
    if (conversation.unread_count > 0) {
      clearUnread(conversation.conversation_id);
      markAsRead(conversation.conversation_id, currentUserId).then(() => refresh());
    }
  };

  const handleClearChat = () => {
    refetch(); 
  };

  return (
    <div className="flex h-full w-full flex-col bg-panel-bg/40">
      
      <div className="flex items-center justify-between px-4 sm:px-5 py-3 bg-panel-surface border-b border-panel-line shrink-0 touch-none md:touch-auto">
        <div className="flex items-center gap-3">
          <button onClick={onBack} aria-label={M.back} className="md:hidden panel-icon-btn h-9 w-9 -ml-1">
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div className="relative">
            <PreviewImage
              src={conversation.other_user_avatar || `https://ui-avatars.com/api/?name=${conversation.other_user_name}&background=random`}
              alt="Avatar"
              className="h-10 w-10 rounded-full object-cover ring-1 ring-panel-line2"
            />
            {isOnline && (
              <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-state-ok ring-2 ring-panel-surface rounded-full"></span>
            )}
          </div>
          
          <div>
            <h3 className="font-display text-[15px] font-bold text-brand-cream">
              {conversation.other_user_name || M.user}
            </h3>
            <p className={`text-xs ${isOnline ? 'text-state-ok font-medium' : 'text-panel-dim'}`}>
              {isOnline ? M.online : formatLastSeen(lastSeenAt, false, language)} 
            </p>
          </div>
        </div>

        <ChatHeaderMenu 
          conversationId={conversation.conversation_id}
          currentUserId={currentUserId}
          isBlocked={conversation.is_blocked}
          onClear={handleClearChat} 
          onDelete={() => setActiveId(null)} 
        />
      </div>

      <div ref={listRef} className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 sm:px-6 py-5 flex flex-col">
        {loading && messages.length === 0 ? (
          <div className="flex justify-center items-center h-full text-sm text-panel-dim">
            {M.loadingMessages}
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col justify-center items-center h-full text-sm text-panel-dim">
            <p>{M.noMessages}</p>
            <p>{M.sayHi}</p>
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble 
              key={msg.id} 
              message={msg} 
              isMine={msg.sender_id === currentUserId} 
            />
          ))
        )}
      </div>

      <MessageInput 
        conversationId={conversation.conversation_id}
        currentUserId={currentUserId}
        isBlocked={conversation.is_blocked}
        otherIsBlocked={conversation.other_is_blocked}
        onMessageSent={addOptimisticMessage} 
        onMessageFailed={removeOptimisticMessage}
        onFocus={handleInputFocus} 
      />

    </div>
  );
}