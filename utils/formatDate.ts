// utils/formatDate.ts
// Todas las fechas y horas del sitio se muestran en hora de Nashville, TN (America/Chicago),
// con fecha MM/DD/YYYY y hora en formato 12 h (AM/PM), sin importar la zona del navegador.

export const NASHVILLE_TZ = 'America/Chicago';

const isDateOnly = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

const toDate = (date: string | Date): Date | null => {
  const d = typeof date === 'string' ? new Date(date) : date;
  return isNaN(d.getTime()) ? null : d;
};

/** Año, mes y día de un instante según el calendario de Nashville. */
function nashvilleParts(d: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: NASHVILLE_TZ, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(d);
  const get = (type: string) => parts.find(p => p.type === type)?.value ?? '';
  return { year: get('year'), month: get('month'), day: get('day') };
}

/**
 * Día (YYYY-MM-DD) de una fecha según Nashville. Una fecha sin hora ("2026-12-18")
 * se devuelve tal cual; un timestamp se convierte al día que era en Nashville.
 */
export function toNashvilleDateKey(date: string | Date | null): string {
  if (!date) return '';
  if (typeof date === 'string' && isDateOnly(date)) return date;
  const d = toDate(date);
  if (!d) return '';
  const { year, month, day } = nashvilleParts(d);
  return `${year}-${month}-${day}`;
}

/** Hoy en Nashville, YYYY-MM-DD. */
export function todayNashville(): string {
  return toNashvilleDateKey(new Date());
}

/** Mes actual en Nashville, YYYY-MM. */
export function currentMonthNashville(): string {
  return todayNashville().slice(0, 7);
}

/** Año actual en Nashville. */
export function currentYearNashville(): number {
  return Number(todayNashville().slice(0, 4));
}

/** Hoy en Nashville como Date local a medianoche (para calendarios que trabajan con Date). */
export function todayNashvilleAsDate(): Date {
  return new Date(todayNashville() + 'T00:00:00');
}

/** MM/DD/YYYY. */
export function formatDateMDY(date: string | Date | null): string {
  const key = toNashvilleDateKey(date);
  if (!key) return '';
  const [y, m, d] = key.split('-');
  return `${m}/${d}/${y}`;
}

/** MM/DD/YYYY, hh:mm AM/PM (hora de Nashville). */
export function formatDateTimeMDY(date: string | Date | null): string {
  if (!date) return '';
  const d = toDate(date);
  if (!d) return '';
  return d.toLocaleString('en-US', {
    timeZone: NASHVILLE_TZ,
    month: '2-digit', day: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true,
  });
}

/** hh:mm AM/PM (hora de Nashville). */
export function formatTimeNashville(date: string | Date | null): string {
  if (!date) return '';
  const d = toDate(date);
  if (!d) return '';
  return d.toLocaleTimeString('en-US', {
    timeZone: NASHVILLE_TZ,
    hour: '2-digit', minute: '2-digit', hour12: true,
  });
}

/** MM/DD. */
export function formatShortMD(date: string | Date | null): string {
  const key = toNashvilleDateKey(date);
  if (!key) return '';
  const [, m, d] = key.split('-');
  return `${m}/${d}`;
}

/** Hora guardada como "HH:MM" (24 h) → "h:mm AM/PM". */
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
  const d = toDate(date);
  if (!d) return '';
  if (toNashvilleDateKey(d) === todayNashville()) return formatTimeNashville(d);
  return formatShortMD(d) + ' · ' + formatTimeNashville(d);
}
