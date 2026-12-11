// components/chat/ChatFAB.tsx
'use client';
import { useRouter, usePathname } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import { useChat } from './ChatContext';

export function ChatFAB() {
  const { totalUnread } = useChat();
  const router = useRouter();
  const pathname = usePathname();

  // No mostrar el botón si ya estamos dentro de la página del chat
  if (pathname === '/panel/chat') return null;

  return (
    <button
      onClick={() => router.push('/panel/chat')}
      aria-label={`Abrir chat${totalUnread ? `, ${totalUnread} mensajes pendientes` : ''}`}
      className="fixed bottom-6 right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-blue-600 text-white shadow-xl transition-transform hover:scale-105 active:scale-95"
    >
      <MessageCircle className="h-6 w-6" />
      
      {totalUnread > 0 && (
        <span className="absolute -top-1 -right-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold leading-none text-white ring-2 ring-white">
          {totalUnread > 99 ? '99+' : totalUnread}
        </span>
      )}
    </button>
  );
}