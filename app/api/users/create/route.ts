// app/api/users/create/route.ts
import { NextResponse } from 'next/server';
import {
  requireRole, getSupabaseAdmin, canAssignRole, cleanStr, EMAIL_RE,
} from '@/utils/supabase/api-auth';

export async function POST(request: Request) {
  const auth = await requireRole(['admin', 'developer', 'supervisor']);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  if (!body) return NextResponse.json({ error: 'Solicitud inválida' }, { status: 400 });

  const email = cleanStr(body.email, 254)?.toLowerCase() ?? '';
  const password = typeof body.password === 'string' ? body.password : '';
  const role = cleanStr(body.role, 30) ?? '';
  const firstName = cleanStr(body.firstName, 80);
  const lastName = cleanStr(body.lastName, 80);
  const username = cleanStr(body.username, 50);
  const avatarUrl = cleanStr(body.avatarUrl, 500);
  const color = cleanStr(body.color, 20) || '#3b82f6';

  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: 'Correo inválido' }, { status: 400 });
  if (password.length < 6) return NextResponse.json({ error: 'La contraseña debe tener al menos 6 caracteres' }, { status: 400 });

  // 🔒 Un usuario solo puede asignar roles que su propio rol le permite
  if (!canAssignRole(auth.profile.role, role)) {
    return NextResponse.json({ error: 'No tienes permiso para asignar ese rol' }, { status: 403 });
  }

  const supabaseAdmin = getSupabaseAdmin();

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: {
      first_name: firstName, last_name: lastName, username, role,
      avatar_url: avatarUrl, color,
    },
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const { error: profileError } = await supabaseAdmin.from('profiles').upsert({
    id: data.user.id,
    email,
    first_name: firstName, last_name: lastName, username, role,
    avatar_url: avatarUrl, color,
  });

  if (profileError) {
    // Evita dejar un usuario de auth sin perfil
    await supabaseAdmin.auth.admin.deleteUser(data.user.id);
    return NextResponse.json({ error: profileError.message }, { status: 400 });
  }

  return NextResponse.json({ success: true, user: { id: data.user.id, email } });
}