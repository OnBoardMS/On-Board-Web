// components/chat/InboxItem.tsx
'use client';
import PreviewImage from "@/components/PreviewImage";
import { InboxItem as InboxItemType } from './ChatContext';
import { usePanelT } from '@/hooks/usePanelT';
import { toNashvilleDateKey, todayNashville, formatTimeNashville, formatShortMD, formatDateMDY } from '@/utils/formatDate';

function formatTime(isoString: string | null): string {
  if (!isoString) return '';
  const dayKey = toNashvilleDateKey(isoString);
  if (!dayKey) return '';
  const todayKey = todayNashville();

  // Si es hoy (en Nashville), mostrar hora (h:mm AM/PM)
  if (dayKey === todayKey) return formatTimeNashville(isoString);

  // Si es este año, mostrar mes y día (MM/DD)
  if (dayKey.slice(0, 4) === todayKey.slice(0, 4)) return formatShortMD(isoString);

  // Si es de otro año, mostrar fecha completa (MM/DD/YYYY)
  return formatDateMDY(isoString);
}

export function InboxItem({ 
  item, 
  isActive, 
  onClick 
}: { 
  item: InboxItemType; 
  isActive: boolean; 
  onClick: () => void;
}) {
  const { t } = usePanelT();
  const M = t.messenger;
  const hasUnread = item.unread_count > 0;
  
  // Si el último mensaje lo envié yo, pongo "Tú: "
  const isMine = item.last_message_sender !== item.other_user_id;
  const prefix = isMine && item.last_message ? M.you : '';

  return (
    <li>
      <button
        onClick={onClick}
        aria-current={isActive ? 'true' : undefined}
        className={`w-full flex items-center gap-3 rounded-xl px-3 py-3 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400/60 ${
          isActive ? 'bg-panel-raised ring-1 ring-panel-line2' : 'hover:bg-white/[0.04]'
        }`}
      >
        {/* Avatar */}
        <div className="relative shrink-0">
          <PreviewImage
            src={item.other_user_avatar || `https://ui-avatars.com/api/?name=${item.other_user_name}&background=random`}
            alt={item.other_user_name || M.user}
            className="h-11 w-11 rounded-full object-cover ring-1 ring-panel-line2"
          />
        </div>

        {/* Contenido */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-0.5">
            <span className={`truncate text-sm ${hasUnread ? 'font-bold text-brand-cream' : 'font-medium text-brand-cream/90'}`}>
              {item.other_user_name || M.unknownUser}
            </span>
            <span className={`text-[11px] shrink-0 tabular-nums ${hasUnread ? 'font-bold text-blue-400' : 'text-panel-dim'}`}>
              {formatTime(item.last_message_at)}
            </span>
          </div>
          
          <div className="flex items-center justify-between gap-2">
            <span className={`truncate text-xs ${hasUnread ? 'font-semibold text-brand-cream/85' : 'text-panel-muted'}`}>
              {prefix}{item.last_message || M.newChat}
            </span>
            
            {/* Badge de no leídos (cantidad de MENSAJES) */}
            {hasUnread && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-blue-500 px-1.5 text-[10px] font-bold text-white tabular-nums shrink-0">
                {item.unread_count > 99 ? '99+' : item.unread_count}
              </span>
            )}
          </div>
        </div>
      </button>
    </li>
  );
}