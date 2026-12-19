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
        className={`max-w-[75%] md:max-w-[60%] rounded-2xl px-4 py-2.5 ${
          isMine
            ? 'bg-blue-500 text-white rounded-br-md shadow-cta'
            : 'bg-panel-raised text-brand-cream ring-1 ring-panel-line rounded-bl-md'
        }`}
      >
        <p className="text-[14.5px] leading-relaxed whitespace-pre-wrap break-words">{message.content}</p>
        <span className={`block text-[10.5px] mt-1 text-right tabular-nums ${isMine ? 'text-white/70' : 'text-panel-dim'}`}>
          {time}
        </span>
      </div>
    </div>
  );
}