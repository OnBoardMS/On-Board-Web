"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, XCircle, X } from "lucide-react";
import { usePanelT } from "@/hooks/usePanelT";

export type ToastProps = {
  message: string;
  type: "success" | "error";
  onClose: () => void;
};

export default function Toast({ message, type, onClose }: ToastProps) {
  const [isVisible, setIsVisible] = useState(false);
  const { t } = usePanelT();

  useEffect(() => {
    // Animación de entrada
    setTimeout(() => setIsVisible(true), 10);
    
    // Auto-cerrar a los 4 segundos
    const timer = setTimeout(() => {
      handleClose();
    }, 4000);

    return () => clearTimeout(timer);
  }, []);

  const handleClose = () => {
    setIsVisible(false);
    setTimeout(onClose, 300); // Esperar a que termine la animación de salida
  };

  return (
    <div
      role={type === "error" ? "alert" : "status"}
      className={`fixed bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-md z-[100] flex items-start gap-3 rounded-2xl bg-panel-raised/95 px-4 py-3.5 sm:px-5 shadow-pop ring-1 backdrop-blur-xl transition-[opacity,transform] duration-300 ease-out ${
        isVisible ? "translate-y-0 opacity-100" : "translate-y-10 opacity-0"
      } ${
        type === "success"
          ? "ring-state-ok/30 text-state-ok"
          : "ring-state-danger/30 text-state-danger"
      }`}
    >
      {type === "success" ? (
        <CheckCircle2 className="h-5 w-5 shrink-0 mt-px" />
      ) : (
        <XCircle className="h-5 w-5 shrink-0 mt-px" />
      )}

      <p className="flex-1 min-w-0 text-sm font-medium text-brand-cream [overflow-wrap:anywhere]">{message}</p>

      <button onClick={handleClose} aria-label={t.messenger.closeNotice} className="-mr-1 -mt-0.5 panel-icon-btn h-7 w-7 shrink-0">
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}