'use client';
import { useState, useRef, useEffect } from 'react';
import { MoreVertical, Trash2, Eraser, Ban } from 'lucide-react';
import { clearChat, deleteChat, blockUser } from './hooks/useChatActions';
import { useChat } from './ChatContext';

export function ChatHeaderMenu({ 
  conversationId, 
  currentUserId, 
  isBlocked,
  onClear,
  onDelete
}: { 
  conversationId: string; 
  currentUserId: string; 
  isBlocked: boolean;
  onClear?: () => void; 
  onDelete?: () => void; 
}) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const { refresh } = useChat();

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleAction = async (action: () => Promise<void>, callback?: () => void) => {
    await action();
    setIsOpen(false);
    await refresh(); 
    if (callback) callback(); 
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 rounded-full hover:bg-white/5 transition-colors text-gray-400"
      >
        <MoreVertical className="h-5 w-5" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1 w-48 rounded-xl bg-[#19212f] border border-white/10 shadow-lg py-1 z-50 animate-in fade-in zoom-in-95 duration-100">
          
          <button
            onClick={() => handleAction(() => clearChat(conversationId, currentUserId), onClear)}
            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-300 hover:bg-white/5 hover:text-white text-left transition-colors"
          >
            <Eraser className="h-4 w-4" /> Vaciar chat
          </button>

          <button
            onClick={() => handleAction(() => blockUser(conversationId, currentUserId, !isBlocked))}
            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-300 hover:bg-white/5 hover:text-white text-left transition-colors"
          >
            <Ban className="h-4 w-4" /> {isBlocked ? 'Desbloquear usuario' : 'Bloquear usuario'}
          </button>

          <div className="h-px bg-white/10 my-1" />

          <button
            onClick={() => handleAction(() => deleteChat(conversationId, currentUserId), onDelete)}
            className="w-full flex items-center gap-2 px-4 py-2 text-sm text-red-400 hover:bg-red-500/10 hover:text-red-300 text-left transition-colors"
          >
            <Trash2 className="h-4 w-4" /> Eliminar chat
          </button>

        </div>
      )}
    </div>
  );
}