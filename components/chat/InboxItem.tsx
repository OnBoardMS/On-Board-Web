// components/chat/InboxItem.tsx
'use client';
import { InboxItem as InboxItemType } from './ChatContext';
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
  const hasUnread = item.unread_count > 0;
  
  // Si el último mensaje lo envié yo, pongo "Tú: "
  const isMine = item.last_message_sender !== item.other_user_id;
  const prefix = isMine && item.last_message ? 'Tú: ' : '';

  return (
    <li>
      <button
        onClick={onClick}
        className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-neutral-50 ${
          isActive ? 'bg-blue-50/50' : ''
        }`}
      >
        {/* Avatar */}
        <div className="relative shrink-0">
          <img
            src={item.other_user_avatar || `https://ui-avatars.com/api/?name=${item.other_user_name}&background=random`}
            alt={item.other_user_name || 'Usuario'}
            className="h-12 w-12 rounded-full object-cover border border-neutral-200"
          />
        </div>

        {/* Contenido */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-0.5">
            <span className={`truncate text-sm ${hasUnread ? 'font-bold text-neutral-900' : 'font-medium text-neutral-700'}`}>
              {item.other_user_name || 'Usuario desconocido'}
            </span>
            <span className={`text-[11px] shrink-0 ${hasUnread ? 'font-bold text-blue-600' : 'text-neutral-400'}`}>
              {formatTime(item.last_message_at)}
            </span>
          </div>
          
          <div className="flex items-center justify-between gap-2">
            <span className={`truncate text-xs ${hasUnread ? 'font-semibold text-neutral-800' : 'text-neutral-500'}`}>
              {prefix}{item.last_message || 'Nuevo chat'}
            </span>
            
            {/* Badge de no leídos (cantidad de MENSAJES) */}
            {hasUnread && (
              <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-blue-600 px-1.5 text-[10px] font-bold text-white shrink-0">
                {item.unread_count > 99 ? '99+' : item.unread_count}
              </span>
            )}
          </div>
        </div>
      </button>
    </li>
  );
}