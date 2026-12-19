// components/PanelSelect.tsx
"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

type Option = { value: string; label: string };

type Props = {
  value: string;
  onChange: (value: string) => void;
  options: Option[];
  ariaLabel: string;
  className?: string;
};

/**
 * Lista desplegable con el estilo del panel (reemplaza al <select> nativo, que en el
 * celular abre la lista del sistema). Mismo contrato: value + onChange(value).
 */
export default function PanelSelect({ value, onChange, options, ariaLabel, className = "" }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const listId = useId();

  const selectedIndex = Math.max(0, options.findIndex(o => o.value === value));
  const selected = options[selectedIndex];

  // Cerrar al tocar fuera
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  // Mantener visible la opción activa al moverse con el teclado
  useEffect(() => {
    if (!open) return;
    const el = listRef.current?.children[active] as HTMLElement | undefined;
    el?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const openList = () => { setActive(selectedIndex); setOpen(true); };

  const choose = (i: number) => {
    onChange(options[i].value);
    setOpen(false);
    buttonRef.current?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp" || e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openList();
      }
      return;
    }
    if (e.key === "Escape") { e.preventDefault(); setOpen(false); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setActive(i => Math.min(options.length - 1, i + 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive(i => Math.max(0, i - 1)); }
    else if (e.key === "Home") { e.preventDefault(); setActive(0); }
    else if (e.key === "End") { e.preventDefault(); setActive(options.length - 1); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(active); }
    else if (e.key === "Tab") setOpen(false);
  };

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={onKeyDown}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        className={`panel-input py-2 text-sm flex items-center justify-between gap-2 text-left ${open ? "ring-2 ring-blue-400/70" : ""}`}
      >
        <span className={`truncate ${selected?.value ? "text-brand-cream" : "text-brand-cream/85"}`}>{selected?.label}</span>
        <ChevronDown className={`h-4 w-4 shrink-0 text-panel-dim transition-transform duration-150 ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <ul
          ref={listRef}
          id={listId}
          role="listbox"
          aria-label={ariaLabel}
          className="absolute left-0 right-0 md:right-auto md:min-w-full top-[calc(100%+6px)] z-50 max-h-72 overflow-y-auto overscroll-contain rounded-xl bg-panel-raised p-1.5 shadow-pop ring-1 ring-panel-line2 animate-pop-in"
        >
          {options.map((o, i) => {
            const isSelected = o.value === value;
            return (
              <li
                key={o.value || "__all"}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={isSelected}
                onPointerEnter={() => setActive(i)}
                onClick={() => choose(i)}
                className={`flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 md:py-2 text-sm cursor-pointer select-none whitespace-nowrap transition-colors duration-100 ${
                  i === active ? "bg-white/[0.07] text-brand-cream" : "text-brand-cream/80"
                } ${isSelected ? "font-semibold text-brand-cream" : ""}`}
              >
                {o.label}
                {isSelected && <Check className="h-4 w-4 shrink-0 text-blue-400" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
