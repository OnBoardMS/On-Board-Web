// utils/push.ts
// Notificaciones push del panel (lado del navegador):
// registrar el service worker, pedir permiso, crear el "buzón" del dispositivo y guardarlo en Supabase.
"use client";

import type { SupabaseClient } from "@supabase/supabase-js";

const SW_URL = "/sw.js";
const SW_SCOPE = "/panel/";

export type PushStatus =
  | "unsupported"     // el navegador no tiene notificaciones push
  | "needs-install"   // iPhone/iPad: hay que agregar el panel a la pantalla de inicio
  | "not-configured"  // falta la clave pública en las variables de entorno
  | "denied"          // la persona bloqueó las notificaciones en los ajustes
  | "off"             // se puede activar
  | "on";             // este dispositivo ya recibe notificaciones

const publicKey = () => process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || "";

const isIOS = () =>
  /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches || (navigator as any).standalone === true;

const hasPushApi = () =>
  "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

function keyToBytes(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Registra el service worker del panel (no pide permisos). */
export async function registerServiceWorker() {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return null;
  try {
    return await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE });
  } catch (e) {
    console.warn("No se pudo registrar el service worker", e);
    return null;
  }
}

async function getSubscription() {
  const reg = await navigator.serviceWorker.getRegistration(SW_SCOPE);
  return reg ? reg.pushManager.getSubscription() : null;
}

/** Estado de las notificaciones en ESTE dispositivo. */
export async function getPushStatus(): Promise<PushStatus> {
  if (typeof window === "undefined") return "unsupported";
  if (!hasPushApi()) return isIOS() && !isStandalone() ? "needs-install" : "unsupported";
  if (!publicKey()) return "not-configured";
  if (Notification.permission === "denied") return "denied";
  const sub = await getSubscription();
  return sub && Notification.permission === "granted" ? "on" : "off";
}

async function saveSubscription(supabase: SupabaseClient, sub: PushSubscription) {
  const json = sub.toJSON();
  const { error } = await supabase.rpc("register_push_subscription", {
    p_endpoint: sub.endpoint,
    p_p256dh: json.keys?.p256dh ?? "",
    p_auth: json.keys?.auth ?? "",
    p_user_agent: navigator.userAgent,
  });
  if (error) throw error;
}

/** Activa las notificaciones en este dispositivo. Debe llamarse al tocar un botón. */
export async function enablePush(supabase: SupabaseClient): Promise<PushStatus> {
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission === "denied" ? "denied" : "off";

  const reg = (await registerServiceWorker()) ?? (await navigator.serviceWorker.getRegistration(SW_SCOPE));
  if (!reg) throw new Error("Service worker no disponible");
  await navigator.serviceWorker.ready;

  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyToBytes(publicKey()) });
  }
  await saveSubscription(supabase, sub);
  return "on";
}

/** Desactiva las notificaciones en este dispositivo (y lo quita de Supabase). */
export async function disablePush(supabase: SupabaseClient): Promise<PushStatus> {
  const sub = await getSubscription();
  if (sub) {
    await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
    await sub.unsubscribe().catch(() => {});
  }
  return "off";
}

/**
 * Al abrir el panel: registra el service worker y, si este dispositivo ya tenía las
 * notificaciones activas, vuelve a guardar su buzón (por si cambió o se borró).
 */
export async function refreshPushSubscription(supabase: SupabaseClient) {
  if (typeof window === "undefined" || !hasPushApi() || !publicKey()) return;
  await registerServiceWorker();
  if (Notification.permission !== "granted") return;
  const sub = await getSubscription();
  if (sub) await saveSubscription(supabase, sub).catch(() => {});
}
