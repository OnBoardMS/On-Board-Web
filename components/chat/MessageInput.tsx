'use client';
import { useState, useRef, useEffect } from 'react';
import { SendHorizontal, Ban } from 'lucide-react';
import { usePanelT } from '@/hooks/usePanelT';
import { sendMessage } from './hooks/useChatActions';
import { Message } from './hooks/useMessages';

export function MessageInput({ 
  conversationId, 
  currentUserId,
  isBlocked,
  otherIsBlocked,
  onMessageSent,
  onMessageFailed,
  onFocus 
}: { 
  conversationId: string; 
  currentUserId: string;
  isBlocked: boolean;
  otherIsBlocked: boolean;
  onMessageSent?: (msg: Message) => void;
  onMessageFailed?: (id: string) => void;
  onFocus?: () => void; 
}) {
  const [text, setText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const { t } = usePanelT();
  const M = t.messenger;
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // En computadora el cursor queda listo para escribir al abrir el chat.
  // En celular no: el teclado se abre solo cuando la persona toca el campo.
  useEffect(() => {
    if (window.matchMedia('(hover: none) and (pointer: coarse)').matches) return;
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
      
      // Si la base de datos rechaza el mensaje (porque nos bloquearon)
      if (onMessageFailed) onMessageFailed(tempId);

      if (error.code === '42501' || error.message?.includes('policy')) {
        setSendError(M.cantSend);
      } else {
        setSendError(M.networkError);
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
      <div className="p-4 border-t border-panel-line bg-panel-surface text-center text-sm text-panel-muted flex items-center justify-center gap-2">
        <Ban className="h-4 w-4" /> {M.youBlocked}
      </div>
    );
  }

  if (otherIsBlocked) {
    return (
      <div className="p-4 border-t border-panel-line bg-panel-surface text-center text-sm text-state-danger flex items-center justify-center gap-2">
        <Ban className="h-4 w-4" /> {M.blockedYou}
      </div>
    );
  }

  return (
    <div className="flex flex-col border-t border-panel-line bg-panel-surface">
      {/* Aviso arriba del input */}
      {sendError && (
        <div className="bg-state-danger/10 text-state-danger text-xs py-2 px-4 text-center border-b border-state-danger/20">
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
          placeholder={M.placeholder}
          className="panel-input flex-1 max-h-32 min-h-[44px] resize-none"
          rows={1}
        />
        <button
          onClick={handleSend}
          disabled={!text.trim() || isSending}
          aria-label={M.send}
          className="shrink-0 h-11 w-11 rounded-full bg-blue-500 text-white shadow-cta flex items-center justify-center disabled:opacity-40 disabled:shadow-none disabled:cursor-not-allowed hover:bg-blue-400 active:scale-[0.95] transition-[background-color,transform] duration-150"
        >
          <SendHorizontal className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}