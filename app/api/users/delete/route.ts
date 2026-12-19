// app/api/users/delete/route.ts
import { NextResponse } from 'next/server';
import { requireRole, getSupabaseAdmin, canManageUser, cleanStr } from '@/utils/supabase/api-auth';

export async function POST(request: Request) {
  const auth = await requireRole(['admin', 'developer']);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const userId = cleanStr(body?.userId, 64);
  if (!userId) return NextResponse.json({ error: 'Solicitud inválida' }, { status: 400 });

  if (userId === auth.user.id) {
    return NextResponse.json({ error: 'No puedes eliminarte a ti mismo' }, { status: 400 });
  }

  const supabaseAdmin = getSupabaseAdmin();

  const { data: targetProfile } = await supabaseAdmin
    .from('profiles')
    .select('first_name, last_name, email, role')
    .eq('id', userId)
    .single();

  // 🔒 Un admin no puede eliminar a un developer
  if (targetProfile && !canManageUser(auth.profile.role, targetProfile.role)) {
    return NextResponse.json({ error: 'No tienes permiso para eliminar a este usuario' }, { status: 403 });
  }

  const targetName = targetProfile
    ? `${targetProfile.first_name || ''} ${targetProfile.last_name || ''}`.trim() || targetProfile.email
    : userId;

  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const adminName = `${auth.profile.first_name || ''} ${auth.profile.last_name || ''}`.trim() || auth.user.email;
  await supabaseAdmin.from('audit_logs').insert({
    user_id: auth.user.id,
    user_name: adminName,
    user_role: auth.profile.role,
    action: 'delete',
    entity_type: 'profiles',
    entity_id: userId,
    description: `Eliminó usuario: ${targetName}`,
  });

  return NextResponse.json({ success: true });
}