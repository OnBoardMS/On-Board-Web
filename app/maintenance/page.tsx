// app/maintenance/page.tsx
import { headers } from "next/headers";
import type { Metadata } from "next";
import MaintenanceScreen from "@/components/MaintenanceScreen";
import MaintenanceReload from "@/components/MaintenanceReload";

export const metadata: Metadata = {
  title: "Mantenimiento - On Board",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function MaintenancePage() {
  // El middleware envía el mensaje configurado en system_settings
  const raw = (await headers()).get("x-maintenance-message");
  let message = "Estamos en mantenimiento. Volvemos pronto.";
  if (raw) {
    try { message = decodeURIComponent(raw) || message; } catch {}
  }
  return (
    <>
      <MaintenanceScreen message={message} />
      <MaintenanceReload />
    </>
  );
}