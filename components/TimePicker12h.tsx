// components/TimePicker12h.tsx
"use client";

interface Props {
  value: string; // "HH:MM" o "HH:MM:SS" (24h) o ""
  onChange: (value: string) => void;
  disabled?: boolean;
}

export function TimePicker12h({ value, onChange, disabled }: Props) {
  const hasValue = !!value;
  let hour24 = 0;
  let minute = 0;

  if (value) {
    const parts = value.split(':');
    hour24 = parseInt(parts[0], 10) || 0;
    minute = parseInt(parts[1], 10) || 0;
  }

  const period: 'AM' | 'PM' = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 || 12;

  const buildValue = (h12: number, min: number, per: 'AM' | 'PM') => {
    let h24 = h12 % 12;
    if (per === 'PM') h24 += 12;
    return `${String(h24).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
  };

  const handleHour = (h12: number) => onChange(buildValue(h12, minute, period));
  const handleMinute = (min: number) => onChange(buildValue(hour12, min, period));
  const handlePeriod = (per: 'AM' | 'PM') => onChange(buildValue(hour12, minute, per));

  return (
    <div className="flex gap-1.5">
      <select
        value={hasValue ? hour12 : ''}
        onChange={e => {
          if (e.target.value === '') { onChange(''); return; }
          handleHour(parseInt(e.target.value, 10));
        }}
        disabled={disabled}
        className="flex-1 bg-[#070a12] border border-white/10 rounded-xl px-3 py-3 text-sm text-brand-cream focus:border-blue-500 disabled:opacity-50"
      >
        <option value="">--</option>
        {Array.from({ length: 12 }, (_, i) => i + 1).map(h => (
          <option key={h} value={h}>{h}</option>
        ))}
      </select>
      <span className="text-gray-500 self-center font-medium">:</span>
      <select
        value={hasValue ? minute : ''}
        onChange={e => {
          if (e.target.value === '') { onChange(''); return; }
          handleMinute(parseInt(e.target.value, 10));
        }}
        disabled={disabled}
        className="flex-1 bg-[#070a12] border border-white/10 rounded-xl px-3 py-3 text-sm text-brand-cream focus:border-blue-500 disabled:opacity-50"
      >
        <option value="">--</option>
        {Array.from({ length: 60 }, (_, i) => i).map(m => (
          <option key={m} value={m}>{String(m).padStart(2, '0')}</option>
        ))}
      </select>
      <select
        value={period}
        onChange={e => {
          if (!hasValue) { onChange(buildValue(12, 0, e.target.value as 'AM' | 'PM')); return; }
          handlePeriod(e.target.value as 'AM' | 'PM');
        }}
        disabled={disabled}
        className="bg-[#070a12] border border-white/10 rounded-xl px-3 py-3 text-sm text-brand-cream focus:border-blue-500 disabled:opacity-50"
      >
        <option value="AM">AM</option>
        <option value="PM">PM</option>
      </select>
    </div>
  );
}