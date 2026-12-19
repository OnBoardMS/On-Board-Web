// components/MaintenanceReload.tsx
"use client";
import { useEffect } from "react";

/** Recarga la página cada minuto para detectar cuándo termina el mantenimiento. */
export default function MaintenanceReload({ seconds = 60 }: { seconds?: number }) {
  useEffect(() => {
    const t = setTimeout(() => window.location.reload(), seconds * 1000);
    return () => clearTimeout(t);
  }, [seconds]);
  return null;
}