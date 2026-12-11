// utils/formatLastSeen.ts

/**
 * Formatea la fecha de última conexión.
 * @param lastSeenAt - Fecha en formato ISO o null
 * @param isOnline - Booleano que indica si el usuario está en línea por Realtime
 */
export function formatLastSeen(lastSeenAt: string | null, isOnline: boolean): string {
  if (isOnline) return 'En línea';
  if (!lastSeenAt) return 'Desconectado';

  const date = new Date(lastSeenAt);
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  // Menos de 60 segundos
  if (diffInSeconds < 60) {
    return 'Últ. vez hace un momento';
  }

  // Menos de 1 hora (minutos)
  if (diffInSeconds < 3600) {
    const mins = Math.floor(diffInSeconds / 60);
    return `Últ. vez hace ${mins} min`;
  }

  // Mismo día (horas)
  const isToday = now.getDate() === date.getDate() && now.getMonth() === date.getMonth() && now.getFullYear() === date.getFullYear();
  if (isToday) {
    const time = date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    return `Últ. vez hoy a las ${time}`;
  }

  // Ayer
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const isYesterday = yesterday.getDate() === date.getDate() && yesterday.getMonth() === date.getMonth() && yesterday.getFullYear() === date.getFullYear();
  if (isYesterday) {
    const time = date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    return `Últ. vez ayer a las ${time}`;
  }

  // Hace más días (fecha corta)
  return `Últ. vez el ${date.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' })}`;
}