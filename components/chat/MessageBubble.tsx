'use client';
import { Message } from './hooks/useMessages';
import { formatTimeNashville } from '@/utils/formatDate';

export function MessageBubble({ 
  message, 
  isMine 
}: { 
  message: Message; 
  isMine: boolean;
}) {
  const time = formatTimeNashville(message.created_at);

  return (
    <div className={`flex w-full mb-2 ${isMine ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[75%] md:max-w-[60%] rounded-2xl px-4 py-2 shadow-sm ${
          isMine
            ? 'bg-blue-600 text-white rounded-br-sm'
            : 'bg-[#19212f] text-brand-cream border border-white/5 rounded-bl-sm'
        }`}
      >
        <p className="text-sm whitespace-pre-wrap break-words">{message.content}</p>
        <span className={`block text-[10px] mt-1 text-right ${isMine ? 'text-blue-200' : 'text-gray-500'}`}>
          {time}
        </span>
      </div>
    </div>
  );
}