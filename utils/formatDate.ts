// utils/formatDate.ts
export function formatDateMDY(date: string | Date | null): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date.length === 10 ? date + 'T00:00:00' : date) : date;
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
}

export function formatDateTimeMDY(date: string | Date | null): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return '';
  return d.toLocaleString('en-US', {
    timeZone: 'America/Chicago',
    month: '2-digit', day: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true,
  });
}

export function formatTimeNashville(date: string | Date | null): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('en-US', {
    timeZone: 'America/Chicago',
    hour: '2-digit', minute: '2-digit', hour12: true,
  });
}

export function formatShortMD(date: string | Date | null): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date.length === 10 ? date + 'T00:00:00' : date) : date;
  if (isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit' });
}

export function todayNashville(): string {
  const nashvilleStr = new Date().toLocaleString('en-US', { timeZone: 'America/Chicago' });
  const d = new Date(nashvilleStr);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatTime12h(time24: string | null | undefined): string {
  if (!time24) return 'Todo el día';
  const parts = time24.split(':');
  const hour = parseInt(parts[0], 10);
  const min = parts[1] || '00';
  if (isNaN(hour)) return time24;
  const period = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 || 12;
  return `${hour12}:${min} ${period}`;
}

// Se mantiene para no romper si algún archivo la importa
export function formatShortDateTime(date: string | Date | null): string {
  if (!date) return '';
  const d = typeof date === 'string' ? new Date(date) : date;
  if (isNaN(d.getTime())) return '';
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) return formatTimeNashville(d);
  return d.toLocaleDateString('en-US', {
    timeZone: 'America/Chicago',
    month: 'short', day: 'numeric',
  }) + ' · ' + formatTimeNashville(d);
}