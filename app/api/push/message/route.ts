// app/api/push/message/route.ts
// Supabase llama aquí (Database Webhook) cada vez que se inserta un mensaje en `messages`.
// Envía una notificación push a los dispositivos de los demás participantes de la conversación.
import { NextResponse } from 'next/server';
import { timingSafeEqual } from 'crypto';
import webpush from 'web-push';
import { getSupabaseAdmin } from '@/utils/supabase/api-auth';

export const dynamic = 'force-dynamic';

type MessageRecord = {
  id?: string;
  conversation_id?: string;
  sender_id?: string;
  content?: string;
};

function secretMatches(received: string | null) {
  const expected = process.env.PUSH_WEBHOOK_SECRET;
  if (!expected || !received) return false;
  const a = Buffer.from(received);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!secretMatches(request.headers.get('x-push-secret'))) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }

  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT;
  if (!publicKey || !privateKey || !subject) {
    return NextResponse.json({ error: 'Push no configurado' }, { status: 500 });
  }

  const payload = await request.json().catch(() => null);
  if (payload?.type !== 'INSERT' || payload?.table !== 'messages') {
    return NextResponse.json({ skipped: true });
  }

  const msg = (payload.record || {}) as MessageRecord;
  if (!msg.conversation_id || !msg.sender_id || !msg.content) {
    return NextResponse.json({ skipped: true });
  }

  const admin = getSupabaseAdmin();

  // Destinatarios: los demás participantes que no bloquearon la conversación
  const { data: participants, error: partError } = await admin
    .from('conversation_participants')
    .select('user_id, is_blocked')
    .eq('conversation_id', msg.conversation_id)
    .neq('user_id', msg.sender_id);

  if (partError) return NextResponse.json({ error: partError.message }, { status: 500 });

  const recipientIds = (participants || [])
    .filter((p) => !p.is_blocked)
    .map((p) => p.user_id as string);

  if (recipientIds.length === 0) return NextResponse.json({ sent: 0 });

  const { data: subs, error: subsError } = await admin
    .from('push_subscriptions')
    .select('id, endpoint, p256dh, auth')
    .in('user_id', recipientIds);

  if (subsError) return NextResponse.json({ error: subsError.message }, { status: 500 });
  if (!subs || subs.length === 0) return NextResponse.json({ sent: 0 });

  // Nombre y foto de quien escribe
  const { data: profile } = await admin
    .from('profiles')
    .select('first_name, last_name, full_name, avatar_url')
    .eq('id', msg.sender_id)
    .single();

  const senderName = profile?.first_name
    ? `${profile.first_name} ${profile.last_name || ''}`.trim()
    : profile?.full_name || 'On Board';

  const icon = typeof profile?.avatar_url === 'string' && /^https:\/\//.test(profile.avatar_url)
    ? profile.avatar_url
    : undefined;

  const body = JSON.stringify({
    title: senderName,
    body: msg.content.length > 140 ? `${msg.content.slice(0, 140)}…` : msg.content,
    icon,
    tag: `chat-${msg.conversation_id}`,
    url: '/panel/chat',
  });

  webpush.setVapidDetails(subject, publicKey, privateKey);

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
  return NextResponse.json({ sent, failed: results.length - sent, removed: expired.length });
}
