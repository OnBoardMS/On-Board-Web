// utils/push-server.ts
// Envío de notificaciones push desde el servidor (solo se usa en las rutas /api/push/*).
import { timingSafeEqual } from 'crypto';
import webpush from 'web-push';
import type { SupabaseClient } from '@supabase/supabase-js';

export type PushPayload = {
  title: string;
  body: string;
  icon?: string;
  tag?: string;
  url: string;
};

/** Supabase manda la clave en el header x-push-secret; debe ser igual a PUSH_WEBHOOK_SECRET. */
export function webhookSecretMatches(request: Request) {
  const expected = process.env.PUSH_WEBHOOK_SECRET;
  const received = request.headers.get('x-push-secret');
  if (!expected || !received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Configura las claves VAPID. Devuelve false si falta alguna variable. */
export function configurePush() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) return false;
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return true;
}

/** Solo rutas internas del panel: nunca se abre un enlace externo desde una notificación. */
export function safePanelUrl(link: unknown, fallback = '/panel/dashboard') {
  return typeof link === 'string' && link.startsWith('/panel') && !link.startsWith('//') ? link : fallback;
}

export function shorten(text: string, max = 140) {
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** Envía la notificación a todos los dispositivos de esos usuarios y borra los que ya no existen. */
export async function sendPushToUsers(admin: SupabaseClient, userIds: string[], payload: PushPayload) {
  if (userIds.length === 0) return { sent: 0, failed: 0, removed: 0 };

  const { data: subs, error } = await admin
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .in('user_id', userIds);

  if (error) throw error;
  if (!subs || subs.length === 0) return { sent: 0, failed: 0, removed: 0 };

  const body = JSON.stringify(payload);
  const expired: string[] = [];

  const results = await Promise.allSettled(
    subs.map((s) =>
      webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        body,
        { TTL: 60 * 60 * 24, urgency: 'high' }
      ).catch((err: { statusCode?: number }) => {
        // 404/410: el dispositivo ya no existe (se desinstaló o quitó el permiso)
        if (err?.statusCode === 404 || err?.statusCode === 410) expired.push(s.id);
        throw err;
      })
    )
  );

  if (expired.length > 0) {
    await admin.from('push_subscriptions').delete().in('id', expired);
  }

  const sent = results.filter((r) => r.status === 'fulfilled').length;
  return { sent, failed: results.length - sent, removed: expired.length };
}
