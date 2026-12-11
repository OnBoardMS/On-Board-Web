'use client';
import { useState, useRef, useEffect } from 'react';
import { SendHorizontal, Ban } from 'lucide-react';
import { sendMessage } from './hooks/useChatActions';
import { Message } from './hooks/useMessages';

export function MessageInput({ 
  conversationId, 
  currentUserId,
  isBlocked,
  otherIsBlocked,
  onMessageSent,
  onMessageFailed, // 👈 Recibimos la función para borrar el mensaje
  onFocus 
}: { 
  conversationId: string; 
  currentUserId: string;
  isBlocked: boolean;
  otherIsBlocked: boolean;
  onMessageSent?: (msg: Message) => void;
  onMessageFailed?: (id: string) => void; // 👈 Tipado
  onFocus?: () => void; 
}) {
  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, [conversationId]);

  const handleSend = async () => {
    if (!text.trim() || isBlocked || otherIsBlocked || isSending) return;

    const messageContent = text.trim();
    setText(''); 
    setIsSending(true);
    setSendError(null);

    const tempId = `temp-${Date.now()}`;

    if (onMessageSent) {
      onMessageSent({
        id: tempId,
        conversation_id: conversationId,
        sender_id: currentUserId,
        content: messageContent,
        created_at: new Date().toISOString(),
      });
    }

    try {
      await sendMessage(conversationId, currentUserId, messageContent);
      inputRef.current?.focus();
    } catch (error: any) {
      console.error('Error enviando mensaje:', error);
      
      // 👇 Si la base de datos rechaza el mensaje (porque nos bloquearon)
      if (onMessageFailed) onMessageFailed(tempId);

      if (error.code === '42501' || error.message?.includes('policy')) {
        setSendError('No puedes enviar mensajes a este usuario (te ha bloqueado).');
      } else {
        setSendError('Error de red al enviar el mensaje.');
      }
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault(); 
      handleSend();
    }
  };

  if (isBlocked) {
    return (
      <div className="p-4 border-t border-white/5 bg-[#19212f] text-center text-sm text-gray-500 flex items-center justify-center gap-2">
        <Ban className="h-4 w-4" /> Has bloqueado a este usuario. Desbloquéalo en el menú para enviar mensajes.
      </div>
    );
  }

  if (otherIsBlocked) {
    return (
      <div className="p-4 border-t border-white/5 bg-[#19212f] text-center text-sm text-red-400 flex items-center justify-center gap-2">
        <Ban className="h-4 w-4" /> Este usuario te ha bloqueado. No puedes enviar mensajes.
      </div>
    );
  }

  return (
    <div className="flex flex-col border-t border-white/5 bg-[#19212f]">
      {/* 👇 AVISO ARRIBA DEL INPUT */}
      {sendError && (
        <div className="bg-red-500/10 text-red-400 text-xs py-2 px-4 text-center border-b border-red-500/20">
          {sendError}
        </div>
      )}
      
      <div className="p-3 flex items-end gap-2">
        <textarea
          ref={inputRef}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            if (sendError) setSendError(null); 
          }}
          onKeyDown={handleKeyDown}
          onFocus={onFocus}
          placeholder="Escribe un mensaje..."
          className="flex-1 max-h-32 min-h-[44px] resize-none rounded-xl border border-white/10 bg-[#070a12] px-4 py-3 text-sm text-brand-cream outline-none placeholder-gray-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 transition-all"
          rows={1}
        />
        <button
          onClick={handleSend}
          disabled={!text.trim() || isSending}
          className="shrink-0 h-11 w-11 rounded-full bg-blue-600 text-white flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 transition-colors"
        >
          <SendHorizontal className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}