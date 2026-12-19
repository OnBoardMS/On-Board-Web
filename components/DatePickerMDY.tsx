// components/DatePickerMDY.tsx
"use client";

import { useState, useRef, useEffect } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, X } from "lucide-react";
import { todayNashville, todayNashvilleAsDate } from "@/utils/formatDate";

interface Props {
  value: string; // YYYY-MM-DD (formato interno)
  onChange: (value: string) => void;
  required?: boolean;
  disabled?: boolean;
  placeholder?: string;
}

export function DatePickerMDY({ value, onChange, required, disabled, placeholder = "MM/DD/YYYY" }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [viewDate, setViewDate] = useState(value ? new Date(value + 'T00:00:00') : todayNashvilleAsDate());
  const ref = useRef<HTMLDivElement>(null);

  // Sincronizar viewDate cuando cambia value
  useEffect(() => {
    if (value) {
      setViewDate(new Date(value + 'T00:00:00'));
    }
  }, [value]);

  // Convertir YYYY-MM-DD → MM/DD/YYYY
  const formatDisplay = (iso: string): string => {
    if (!iso) return "";
    const [year, month, day] = iso.split('-');
    return `${month}/${day}/${year}`;
  };

  // Cerrar al hacer clic fuera
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = new Date(year, month, 1).getDay();

  const todayKey = todayNashville();
  const days: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) days.push(null);
  for (let i = 1; i <= daysInMonth; i++) days.push(i);

  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const handleSelectDay = (day: number) => {
    const monthStr = String(month + 1).padStart(2, '0');
    const dayStr = String(day).padStart(2, '0');
    onChange(`${year}-${monthStr}-${dayStr}`);
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={ref}>
      <div className="relative">
        <CalendarIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
        <input
          type="text"
          value={value ? formatDisplay(value) : ""}
          placeholder={placeholder}
          readOnly
          required={required}
          disabled={disabled}
          onClick={() => !disabled && setIsOpen(!isOpen)}
          className="panel-input pl-11 pr-10 cursor-pointer disabled:opacity-50"
        />
        {value && !disabled && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onChange(""); }}
            className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-panel-dim hover:text-state-danger"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {isOpen && (
        <div className="absolute z-50 w-full min-w-[264px] mt-1.5 bg-panel-raised rounded-xl shadow-pop p-3 animate-pop-in origin-top">
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month - 1, 1))}
              className="p-1.5 hover:bg-white/[0.06] rounded-lg text-panel-muted hover:text-brand-cream transition-colors"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-1">
              <select
                value={month}
                onChange={(e) => setViewDate(new Date(year, Number(e.target.value), 1))}
                className="bg-transparent border-none text-brand-cream text-sm font-medium focus:outline-none cursor-pointer"
              >
                {monthNames.map((m, i) => (
                  <option key={m} value={i} className="bg-panel-raised">{m}</option>
                ))}
              </select>
              <input
                type="number"
                value={year}
                onChange={(e) => setViewDate(new Date(Number(e.target.value), month, 1))}
                className="w-16 bg-transparent border-none text-brand-cream text-sm font-medium focus:outline-none text-center"
                min="2000"
                max="2100"
              />
            </div>
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month + 1, 1))}
              className="p-1.5 hover:bg-white/[0.06] rounded-lg text-panel-muted hover:text-brand-cream transition-colors"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Weekdays */}
          <div className="grid grid-cols-7 gap-1 mb-1">
            {weekDays.map(d => (
              <div key={d} className="text-center text-[10.5px] font-medium text-panel-dim py-1">{d}</div>
            ))}
          </div>

          {/* Days */}
          <div className="grid grid-cols-7 gap-1">
            {days.map((day, idx) => {
              if (day === null) return <div key={idx} />;
              const isoDay = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
              const isSelected = isoDay === value;
              const isToday = isoDay === todayKey;
              
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => handleSelectDay(day)}
                  className={`text-xs py-1.5 rounded-lg tabular-nums transition-colors ${
                    isSelected
                      ? 'bg-blue-500 text-white font-semibold shadow-cta'
                      : isToday
                        ? 'ring-1 ring-blue-400/60 text-brand-cream'
                        : 'text-brand-cream/80 hover:bg-white/[0.06]'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}