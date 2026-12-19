'use client';
import { useState, useRef, useEffect } from 'react';
import { MoreVertical, Trash2, Eraser, Ban } from 'lucide-react';
import { usePanelT } from '@/hooks/usePanelT';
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
  const { t } = usePanelT();
  const M = t.messenger;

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
        aria-label={M.options} aria-expanded={isOpen} className="panel-icon-btn h-9 w-9"
      >
        <MoreVertical className="h-5 w-5" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-1.5 w-52 rounded-xl bg-panel-raised shadow-pop p-1 z-50 animate-pop-in origin-top-right">
          
          <button
            onClick={() => handleAction(() => clearChat(conversationId, currentUserId), onClear)}
            className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-brand-cream/85 hover:bg-white/[0.06] hover:text-brand-cream text-left transition-colors"
          >
            <Eraser className="h-4 w-4" /> {M.clear}
          </button>

          <button
            onClick={() => handleAction(() => blockUser(conversationId, currentUserId, !isBlocked))}
            className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-brand-cream/85 hover:bg-white/[0.06] hover:text-brand-cream text-left transition-colors"
          >
            <Ban className="h-4 w-4" /> {isBlocked ? M.unblock : M.block}
          </button>

          <div className="h-px bg-panel-line my-1" />

          <button
            onClick={() => handleAction(() => deleteChat(conversationId, currentUserId), onDelete)}
            className="w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-state-danger hover:bg-state-danger/10 text-left transition-colors"
          >
            <Trash2 className="h-4 w-4" /> {M.deleteChat}
          </button>

        </div>
      )}
    </div>
  );
}