// app/api/users/update/route.ts
import { NextResponse } from 'next/server';
import type { AdminUserAttributes } from '@supabase/supabase-js';
import {
  requireRole, getSupabaseAdmin, canAssignRole, canManageUser, cleanStr, EMAIL_RE,
} from '@/utils/supabase/api-auth';

// Mismos nombres que muestra la página de auditoría
const ROLE_LABELS: Record<string, string> = {
  developer: 'Desarrollador', admin: 'Administrador', supervisor: 'Supervisor',
  community: 'Community Manager', filmmaker: 'Filmmaker', designer: 'Diseñador', pending: 'Pendiente',
};

export async function POST(request: Request) {
  const auth = await requireRole(['admin', 'developer', 'supervisor']);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const userId = cleanStr(body?.userId, 64);
  if (!body || !userId) return NextResponse.json({ error: 'Solicitud inválida' }, { status: 400 });

  const email = cleanStr(body.email, 254)?.toLowerCase() ?? '';
  const firstName = cleanStr(body.firstName, 80);
  const lastName = cleanStr(body.lastName, 80);
  const username = cleanStr(body.username, 50);
  const avatarUrl = cleanStr(body.avatarUrl, 500);
  const color = cleanStr(body.color, 20) || '#3b82f6';
  const password = typeof body.password === 'string' ? body.password.trim() : '';

  if (!EMAIL_RE.test(email)) return NextResponse.json({ error: 'Correo inválido' }, { status: 400 });

  const supabaseAdmin = getSupabaseAdmin();

  // Rol ACTUAL del usuario que se quiere editar
  const { data: target } = await supabaseAdmin
    .from('profiles').select('role, first_name, last_name').eq('id', userId).single();
  if (!target) return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });

  const actorRole = auth.profile.role;

  // No puedes tocar a alguien por encima de tu nivel (ej. supervisor editando a un admin)
  if (userId !== auth.user.id && !canManageUser(actorRole, target.role)) {
    return NextResponse.json({ error: 'No tienes permiso para modificar a este usuario' }, { status: 403 });
  }

  const newRole = cleanStr(body.role, 30) ?? target.role;
  if (newRole !== target.role) {
    // Nadie se cambia su propio rol, y solo se asignan roles permitidos
    if (userId === auth.user.id) {
      return NextResponse.json({ error: 'No puedes cambiar tu propio rol' }, { status: 403 });
    }
    if (!canAssignRole(actorRole, newRole)) {
      return NextResponse.json({ error: 'No tienes permiso para asignar ese rol' }, { status: 403 });
    }
  }

  const authUpdate: AdminUserAttributes = {
    email,
    user_metadata: {
      first_name: firstName, last_name: lastName, username, role: newRole,
      avatar_url: avatarUrl, color,
    },
  };
  if (password.length >= 6) authUpdate.password = password;

  const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(userId, authUpdate);
  if (authError) return NextResponse.json({ error: authError.message }, { status: 400 });

  const { error: profileError } = await supabaseAdmin.from('profiles').update({
    email, first_name: firstName, last_name: lastName, username, role: newRole,
    avatar_url: avatarUrl, color,
  }).eq('id', userId);

  if (profileError) return NextResponse.json({ error: profileError.message }, { status: 400 });

  // Auditoría del cambio de rol. Se registra aquí porque esta ruta es el único camino para cambiar
  // un rol (el trigger prevent_role_change bloquea el cambio desde el cliente) y aquí se sabe quién lo hizo.
  if (newRole !== target.role) {
    const fullName = (first: string | null, last: string | null) => `${first ?? ''} ${last ?? ''}`.trim();
    const targetName = fullName(target.first_name, target.last_name) || email;
    const { error: auditError } = await supabaseAdmin.from('audit_logs').insert({
      user_id: auth.user.id,
      user_name: fullName(auth.profile.first_name, auth.profile.last_name) || auth.user.email,
      user_role: actorRole,
      action: 'update',
      entity_type: 'profiles',
      entity_id: userId,
      description: `Cambió el rol de ${targetName}: ${ROLE_LABELS[target.role] ?? target.role} → ${ROLE_LABELS[newRole] ?? newRole}`,
      metadata: { old_role: target.role, new_role: newRole },
    });
    // El cambio ya se guardó: si falla el registro no se revierte, solo se deja constancia en el log del servidor
    if (auditError) console.error('No se pudo registrar el cambio de rol en auditoría:', auditError.message);
  }

  return NextResponse.json({ success: true });
}