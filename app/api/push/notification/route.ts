// app/api/push/notification/route.ts
// Supabase llama aquí (Database Webhook) cada vez que se inserta un aviso en `notifications`
// (proyecto asignado, proyecto en revisión, visitas, solicitudes, etc.).
// Envía una notificación push a los dispositivos de la persona que recibe el aviso.
import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/utils/supabase/api-auth';
import { webhookSecretMatches, configurePush, sendPushToUsers, safePanelUrl, shorten } from '@/utils/push-server';

export const dynamic = 'force-dynamic';

type NotificationRecord = {
  id?: string;
  user_id?: string;
  title?: string;
  message?: string;
  link?: string | null;
};

export async function POST(request: Request) {
  if (!webhookSecretMatches(request)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  }
  if (!configurePush()) {
    return NextResponse.json({ error: 'Push no configurado' }, { status: 500 });
  }

  const payload = await request.json().catch(() => null);
  if (payload?.type !== 'INSERT' || payload?.table !== 'notifications') {
    return NextResponse.json({ skipped: true });
  }

  const n = (payload.record || {}) as NotificationRecord;
  if (!n.user_id || !n.title) {
    return NextResponse.json({ skipped: true });
  }

  try {
    const result = await sendPushToUsers(getSupabaseAdmin(), [n.user_id], {
      title: n.title,
      body: shorten(n.message || ''),
      tag: n.id ? `notif-${n.id}` : undefined,
      // Al tocarla se abre la sección del aviso (solo rutas del panel)
      url: safePanelUrl(n.link),
    });
    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json({ error: e?.message ?? 'Error' }, { status: 500 });
  }
}
