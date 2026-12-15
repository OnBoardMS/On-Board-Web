// utils/formatDate.ts

/**
 * Formatea una fecha en formato MM/DD/YYYY (estándar de Nashville / USA)
 */
export function formatDateMDY(date: string | Date | null): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date.length === 10 ? date + 'T00:00:00' : date) : date;
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
}

/**
 * Formatea fecha y hora en formato MM/DD/YYYY, hh:mm AM/PM (timezone Nashville)
 */
export function formatDateTimeMDY(date: string | Date | null): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('en-US', {
    timeZone: 'America/Chicago',
    month: '2-digit',
    day: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Formatea una hora en hh:mm AM/PM (timezone Nashville)
 */
export function formatTimeNashville(date: string | Date | null): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', {
    timeZone: 'America/Chicago',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

/**
 * Formatea una fecha corta para tarjetas (MM/DD)
 */
export function formatShortMD(date: string | Date | null): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date.length === 10 ? date + 'T00:00:00' : date) : date;
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit' });
}

/**
 * Helper: fecha actual en Nashville como string YYYY-MM-DD
 */
export function todayNashville(): string {
  const nashvilleStr = new Date().toLocaleString('en-US', { timeZone: 'America/Chicago' });
  const d = new Date(nashvilleStr);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}