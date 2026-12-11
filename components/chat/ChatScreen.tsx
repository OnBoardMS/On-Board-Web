// components/chat/ChatScreen.tsx
'use client';
import { InboxList } from './InboxList';
import { ChatWindow } from './ChatWindow';
import { useChat } from './ChatContext';

export function ChatScreen({ currentUserId }: { currentUserId: string }) {
  const { inbox, activeId, setActiveId, refresh } = useChat();

  const activeConversation = inbox.find((c) => c.conversation_id === activeId) || null;

  const handleChatCreated = async (id: string) => {
    setActiveId(id); 
    await refresh();  
  };

  return (
    <div className="flex h-full w-full overflow-hidden bg-[#070a12] rounded-xl border border-white/5 shadow-sm">
      {/* 👇 Usamos activeConversation para saber si ocultamos o no la lista en móvil */}
      <div className={`w-full md:w-80 lg:w-96 shrink-0 border-r border-white/5 flex-col ${activeConversation ? 'hidden md:flex' : 'flex'}`}>
        <InboxList 
          activeId={activeId} 
          onSelect={setActiveId} 
          currentUserId={currentUserId} 
          onChatCreated={handleChatCreated} 
        />
      </div>

      {/* 👇 Si no hay activeConversation, se oculta en móvil automáticamente */}
      <div className={`flex-1 flex-col ${activeConversation ? 'flex' : 'hidden md:flex'}`}>
        {activeConversation ? (
          <ChatWindow 
            conversation={activeConversation} 
            currentUserId={currentUserId} 
            onBack={() => setActiveId(null)} 
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center text-gray-500 p-8 text-center">
            <div className="w-16 h-16 mb-4 rounded-full bg-[#19212f] flex items-center justify-center border border-white/5">
              <span className="text-2xl">💬</span>
            </div>
            <p>Selecciona un chat para empezar a conversar</p>
          </div>
        )}
      </div>
    </div>
  );
}