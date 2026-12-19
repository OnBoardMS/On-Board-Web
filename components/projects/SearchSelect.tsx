// components/projects/SearchSelect.tsx
"use client";

import { useState } from "react";
import type { LucideIcon } from "lucide-react";

export type SearchOption = { id: string; label: string; color?: string | null };

type Props = {
  label: React.ReactNode;
  labelClassName?: string;
  icon: LucideIcon;
  placeholder: string;
  /** Texto escrito en el buscador. */
  text: string;
  /** Al escribir: el padre actualiza el texto y borra la selección. */
  onTextChange: (text: string) => void;
  onSelect: (option: SearchOption) => void;
  options: SearchOption[];
  emptyText: string;
  /** Abre la lista aunque el buscador esté vacío. */
  openOnEmpty?: boolean;
  /** Muestra un punto con el color de cada opción. */
  showColor?: boolean;
};

/** Buscador con lista desplegable (cliente, responsable, encargado). */
export default function SearchSelect({
  label, labelClassName = "block text-sm text-gray-400 mb-1", icon: Icon, placeholder,
  text, onTextChange, onSelect, options, emptyText, openOnEmpty = false, showColor = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const filtered = options.filter(o => o.label.toLowerCase().includes(text.toLowerCase()));

  return (
    <div className="relative">
      <label className={labelClassName}>{label}</label>
      <div className="relative">
        <Icon className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
        <input
          type="text"
          value={text}
          onChange={e => { onTextChange(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 200)}
          placeholder={placeholder}
          className="w-full bg-[#070a12] border border-white/10 rounded-xl pl-10 pr-4 py-3 text-sm text-brand-cream focus:border-blue-500"
        />
      </div>
      {open && (openOnEmpty || text) && (
        <div className="absolute z-10 w-full mt-1 bg-[#0f1520] border border-white/10 rounded-xl shadow-2xl max-h-48 overflow-y-auto">
          {filtered.length === 0 ? <div className="p-3 text-sm text-gray-500">{emptyText}</div> : filtered.map(o => (
            <button
              key={o.id}
              type="button"
              onClick={() => { onSelect(o); setOpen(false); }}
              className={`w-full text-left px-4 py-2.5 text-sm text-gray-300 hover:bg-white/5${showColor ? " flex items-center gap-2" : ""}`}
            >
              {showColor && <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: o.color || '#3b82f6' }} />}
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
