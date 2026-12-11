// components/chat/InboxList.tsx
'use client';
import { useState, useMemo } from 'react';
import { Search, Plus, Menu } from 'lucide-react'; // 👈 Importamos Menu
import { useChat } from './ChatContext';
import { InboxItem } from './InboxItem';
import { NewChatModal } from './NewChatModal';

export function InboxList({ 
  activeId, 
  onSelect,
  currentUserId,
  onChatCreated 
}: { 
  activeId: string | null; 
  onSelect: (id: string) => void;
  currentUserId: string;
  onChatCreated: (id: string) => void;
}) {
  const { inbox } = useChat();
  const [query, setQuery] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);

  const filteredInbox = useMemo(() => {
    if (!query) return inbox;
    return inbox.filter((c) => 
      c.other_user_name?.toLowerCase().includes(query.toLowerCase())
    );
  }, [inbox, query]);

  return (
    <div className="flex h-full flex-col bg-[#070a12] relative">
      
      <div className="p-4 border-b border-white/5">
        {/* 👇 Contenedor Flex para alinear Título y Menú */}
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold text-brand-cream">Mensajes</h2>
          
          {/* BOTÓN DE 3 RAYITAS (Solo móvil) */}
          <button
            onClick={() => window.dispatchEvent(new Event('toggle-mobile-sidebar'))}
            className="md:hidden p-2 -mr-2 text-gray-400 hover:text-white hover:bg-white/5 rounded-xl transition-colors"
            aria-label="Abrir menú"
          >
            <Menu className="h-6 w-6" />
          </button>
        </div>

        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
          <input
            type="text"
            placeholder="Buscar chats..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-lg bg-[#19212f] py-2.5 pl-9 pr-4 text-sm text-brand-cream outline-none border border-white/5 focus:border-blue-500/50 transition-all"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto">
        {filteredInbox.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">
            {query ? 'No se encontraron chats' : 'No tienes mensajes aún'}
          </div>
        ) : (
          <ul>
            {filteredInbox.map((item) => (
              <InboxItem
                key={item.conversation_id}
                item={item}
                isActive={activeId === item.conversation_id}
                onClick={() => onSelect(item.conversation_id)}
              />
            ))}
          </ul>
        )}
      </div>

      <button
        onClick={() => setShowNewChat(true)}
        className="absolute bottom-6 right-6 h-12 w-12 rounded-full bg-blue-600 text-white shadow-lg flex items-center justify-center hover:bg-blue-700 hover:scale-105 transition-all"
        aria-label="Nuevo chat"
      >
        <Plus className="h-6 w-6" />
      </button>

      {showNewChat && (
        <NewChatModal 
          currentUserId={currentUserId} 
          onClose={() => setShowNewChat(false)} 
          onCreated={(id) => {
            setShowNewChat(false);
            onChatCreated(id);
          }} 
        />
      )}
    </div>
  );
}