// utils/formatLastSeen.ts
import { toNashvilleDateKey, todayNashville, formatTimeNashville, formatDateMDY } from './formatDate';

/**
 * Formatea la fecha de última conexión (días y horas según Nashville).
 * @param lastSeenAt - Fecha en formato ISO o null
 * @param isOnline - Booleano que indica si el usuario está en línea por Realtime
 * @param lang - Idioma del panel (es por defecto)
 */
export function formatLastSeen(lastSeenAt: string | null, isOnline: boolean, lang: 'es' | 'en' = 'es'): string {
  const en = lang === 'en';
  if (isOnline) return en ? 'Online' : 'En línea';
  if (!lastSeenAt) return en ? 'Offline' : 'Desconectado';

  const date = new Date(lastSeenAt);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  // Menos de 60 segundos
  if (diffInSeconds < 60) {
    return en ? 'Last seen just now' : 'Últ. vez hace un momento';
  }

  // Menos de 1 hora (minutos)
  if (diffInSeconds < 3600) {
    const mins = Math.floor(diffInSeconds / 60);
    return en ? `Last seen ${mins} min ago` : `Últ. vez hace ${mins} min`;
  }

  const dayKey = toNashvilleDateKey(date);
  const todayKey = todayNashville();

  // Mismo día (horas)
  if (dayKey === todayKey) {
    return en ? `Last seen today at ${formatTimeNashville(date)}` : `Últ. vez hoy a las ${formatTimeNashville(date)}`;
  }

  // Ayer
  const yesterday = new Date(todayKey + 'T12:00:00Z');
  yesterday.setUTCDate(yesterday.getUTCDate() - 1);
  if (dayKey === yesterday.toISOString().slice(0, 10)) {
    return en ? `Last seen yesterday at ${formatTimeNashville(date)}` : `Últ. vez ayer a las ${formatTimeNashville(date)}`;
  }

  // Hace más días
  return en ? `Last seen on ${formatDateMDY(date)}` : `Últ. vez el ${formatDateMDY(date)}`;
}
