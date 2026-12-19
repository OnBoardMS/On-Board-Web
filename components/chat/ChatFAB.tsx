// components/chat/ChatFAB.tsx
'use client';
import { useRouter, usePathname } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import { useChat } from './ChatContext';
import { usePanelT } from '@/hooks/usePanelT';

export function ChatFAB() {
  const { totalUnread } = useChat();
  const { t } = usePanelT();
  const router = useRouter();
  const pathname = usePathname();

  // No mostrar el botón si ya estamos dentro de la página del chat
  if (pathname === '/panel/chat') return null;

  return (
    <button
      onClick={() => router.push('/panel/chat')}
      aria-label={t.messenger.openChat(totalUnread)}
      className="fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-blue-500 text-white shadow-cta ring-1 ring-white/10 transition-[transform,background-color] duration-150 ease-out hover:bg-blue-400 hover:-translate-y-0.5 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-cream/70"
    >
      <MessageCircle className="h-6 w-6" strokeWidth={1.9} />
      
      {totalUnread > 0 && (
        <span className="absolute -top-1 -right-1 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-state-danger px-1 text-[11px] font-bold leading-none text-white tabular-nums ring-2 ring-panel-bg">
          {totalUnread > 99 ? '99+' : totalUnread}
        </span>
      )}
    </button>
  );
}