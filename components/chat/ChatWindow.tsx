'use client';
import { useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import { InboxItem, useChat } from './ChatContext';
import { useMessages } from './hooks/useMessages';
import { markAsRead } from './hooks/useChatActions';
import { formatLastSeen } from '@/utils/formatLastSeen';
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
  // 👇 Extraemos removeOptimisticMessage
  const { messages, loading, addOptimisticMessage, removeOptimisticMessage, refetch } = useMessages(conversation.conversation_id, currentUserId);
  const { refresh, onlineUsers, clearUnread, setActiveId } = useChat();
  
  const bottomRef = useRef<HTMLDivElement>(null);
  const isOnline = onlineUsers[conversation.other_user_id] || false;

  useEffect(() => {
    markAsRead(conversation.conversation_id, currentUserId)
      .then(() => refresh())
      .catch(console.error);
  }, [conversation.conversation_id, currentUserId, messages.length, refresh]);

  useEffect(() => {
    if (bottomRef.current) {
      setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  }, [messages]);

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
    <div className="flex h-full w-full flex-col bg-[#070a12]">
      
      <div className="flex items-center justify-between px-4 py-3 bg-[#19212f] border-b border-white/5 shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={onBack} className="md:hidden p-1 -ml-1 text-gray-400 hover:bg-white/5 rounded-full">
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div className="relative">
            <img
              src={conversation.other_user_avatar || `https://ui-avatars.com/api/?name=${conversation.other_user_name}&background=random`}
              alt="Avatar"
              className="h-10 w-10 rounded-full object-cover border border-white/10"
            />
            {isOnline && (
              <span className="absolute bottom-0 right-0 w-3 h-3 bg-green-500 border-2 border-[#19212f] rounded-full"></span>
            )}
          </div>
          
          <div>
            <h3 className="text-sm font-bold text-brand-cream">
              {conversation.other_user_name || 'Usuario'}
            </h3>
            <p className={`text-xs ${isOnline ? 'text-green-500 font-medium' : 'text-gray-400'}`}>
              {isOnline ? 'En línea' : formatLastSeen(conversation.other_last_seen_at, false)} 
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

      <div className="flex-1 overflow-y-auto p-4 flex flex-col bg-[#070a12]">
        {loading && messages.length === 0 ? (
          <div className="flex justify-center items-center h-full text-sm text-gray-500">
            Cargando mensajes...
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col justify-center items-center h-full text-sm text-gray-500">
            <p>No hay mensajes aún.</p>
            <p>¡Di hola! 👋</p>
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
        <div ref={bottomRef} />
      </div>

      <MessageInput 
        conversationId={conversation.conversation_id}
        currentUserId={currentUserId}
        isBlocked={conversation.is_blocked}
        otherIsBlocked={conversation.other_is_blocked} // 👈 Pasamos si él me bloqueó
        onMessageSent={addOptimisticMessage} 
        onMessageFailed={removeOptimisticMessage} // 👈 Pasamos la función de borrar
        onFocus={handleInputFocus} 
      />

    </div>
  );
}