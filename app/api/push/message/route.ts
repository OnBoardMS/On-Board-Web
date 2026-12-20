// app/api/push/message/route.ts
// Supabase llama aquí (Database Webhook) cada vez que se inserta un mensaje en `messages`.
// Envía una notificación push a los dispositivos de los demás participantes de la conversación.
import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/utils/supabase/api-auth';
import { webhookSecretMatches, configurePush, sendPushToUsers, shorten } from '@/utils/push-server';

export const dynamic = 'force-dynamic';

type MessageRecord = {
  id?: string;
  conversation_id?: string;
  sender_id?: string;
  content?: string;
};

export async function POST(request: Request) {
  if (!webhookSecretMatches(request)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  if (!configurePush()) {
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

  try {
    const result = await sendPushToUsers(admin, recipientIds, {
      title: senderName,
      body: shorten(msg.content),
      icon,
      tag: `chat-${msg.conversation_id}`,
      // Al tocarla se abre directamente esta conversación
      url: `/panel/chat?c=${encodeURIComponent(msg.conversation_id)}`,
    });
    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? 'Error' }, { status: 500 });
  }
}
