// components/chat/ChatScreen.tsx
'use client';
import { InboxList } from './InboxList';
import { ChatWindow } from './ChatWindow';
import { useChat } from './ChatContext';
import { MessageSquare } from 'lucide-react';
import { usePanelT } from '@/hooks/usePanelT';

export function ChatScreen({ currentUserId }: { currentUserId: string }) {
  const { inbox, activeId, setActiveId, refresh } = useChat();
  const { t } = usePanelT();

  const activeConversation = inbox.find((c) => c.conversation_id === activeId) || null;

  const handleChatCreated = async (id: string) => {
    setActiveId(id); 
    await refresh();  
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-panel-surface md:rounded-2xl md:shadow-card">
      {/* Usamos activeConversation para saber si ocultamos o no la lista en móvil */}
      <div className={`w-full md:w-80 lg:w-96 shrink-0 md:border-r border-panel-line flex-col ${activeConversation ? 'hidden md:flex' : 'flex'}`}>
        <InboxList 
          activeId={activeId} 
          onSelect={setActiveId} 
          currentUserId={currentUserId} 
          onChatCreated={handleChatCreated} 
        />
      </div>

      {/* Si no hay activeConversation, se oculta en móvil automáticamente */}
      <div className={`flex-1 flex-col ${activeConversation ? 'flex' : 'hidden md:flex'}`}>
        {activeConversation ? (
          // key: al cambiar de chat se arma de nuevo desde cero, así no se ve por un momento la conversación
          // anterior (ni su "visto por última vez" o lo que se estaba escribiendo)
          <ChatWindow 
            key={activeConversation.conversation_id}
            conversation={activeConversation} 
            currentUserId={currentUserId} 
            onBack={() => setActiveId(null)} 
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-panel-muted p-8 text-center bg-panel-bg/40">
            <div className="w-14 h-14 mb-4 rounded-2xl bg-blue-500/10 ring-1 ring-blue-400/20 flex items-center justify-center">
              <MessageSquare className="h-6 w-6 text-blue-400" />
            </div>
            <p className="font-display text-[17px] font-bold text-brand-cream">{t.messenger.conversations}</p>
            <p className="mt-1 text-sm">{t.messenger.pickChat}</p>
          </div>
        )}
      </div>
    </div>
  );
}