// components/chat/InboxList.tsx
'use client';
import { useState, useMemo } from 'react';
import { Search, Plus, Menu } from 'lucide-react';
import { usePanelT } from '@/hooks/usePanelT';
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
  const { t } = usePanelT();
  const M = t.messenger;
  const [query, setQuery] = useState('');
  const [showNewChat, setShowNewChat] = useState(false);

  const filteredInbox = useMemo(() => {
    if (!query) return inbox;
    return inbox.filter((c) => 
      c.other_user_name?.toLowerCase().includes(query.toLowerCase())
    );
  }, [inbox, query]);

  return (
    <div className="flex h-full flex-col bg-panel-surface relative">
      
      <div className="p-4 border-b border-panel-line touch-none md:touch-auto">
        <div className="flex items-center justify-between mb-4">
          <h2 className="font-display text-[22px] font-bold tracking-[-0.02em] text-brand-cream">{M.messages}</h2>
          
          {/* BOTÓN DE 3 RAYITAS (Solo móvil) */}
          <button
            onClick={() => window.dispatchEvent(new Event('toggle-mobile-sidebar'))}
            className="md:hidden panel-icon-btn h-10 w-10 -mr-2"
            aria-label={M.openMenu}
          >
            <Menu className="h-6 w-6" />
          </button>
        </div>

        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
          <input
            type="text"
            placeholder={M.searchChats}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="panel-input py-2.5 pl-10"
          />
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 pb-24">
        {filteredInbox.length === 0 ? (
          <div className="p-8 text-center text-sm text-panel-dim">
            {query ? M.noChatsFound : M.noMessagesYet}
          </div>
        ) : (
          <ul className="space-y-0.5">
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
        className="absolute bottom-5 right-5 h-12 w-12 rounded-full bg-blue-500 text-white shadow-cta ring-1 ring-white/10 flex items-center justify-center hover:bg-blue-400 active:scale-[0.96] transition-[background-color,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
        aria-label={M.newChat}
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