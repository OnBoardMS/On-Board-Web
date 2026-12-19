// utils/supabase/api-auth.ts
// Helpers compartidos por las rutas /api/*: autenticación, roles y cliente admin.
import { createClient as createAdminClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { createClient } from '@/utils/supabase/server';

export const VALID_ROLES = [
  'developer', 'admin', 'supervisor', 'community', 'designer', 'filmmaker', 'pending',
] as const;

// Jerarquía: developer > admin > supervisor > el resto.
// Ajusta aquí si tus reglas de negocio son distintas.
const RANK: Record<string, number> = { developer: 3, admin: 2, supervisor: 1 };
const rankOf = (role?: string | null) => RANK[role ?? ''] ?? 0;

/** ¿Puede `actor` asignar el rol `target` (al crear o editar)? */
export function canAssignRole(actor: string, target: string): boolean {
  if (!(VALID_ROLES as readonly string[]).includes(target)) return false;
  if (actor === 'developer') return true;
  if (actor === 'admin') return target !== 'developer';
  return rankOf(target) < rankOf(actor); // supervisor: solo roles por debajo del suyo
}

/** ¿Puede `actor` modificar/eliminar a un usuario cuyo rol actual es `targetRole`? */
export function canManageUser(actor: string, targetRole: string): boolean {
  if (actor === 'developer') return true;
  if (actor === 'admin') return targetRole !== 'developer';
  return rankOf(targetRole) < rankOf(actor);
}

export function getSupabaseAdmin() {
  return createAdminClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );
}

type AuthResult =
  | { ok: true; user: { id: string; email?: string }; profile: { role: string; first_name: string | null; last_name: string | null } }
  | { ok: false; response: NextResponse };

/** Verifica sesión y que el rol esté en la lista permitida. */
export async function requireRole(allowed: string[]): Promise<AuthResult> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false, response: NextResponse.json({ error: 'No autorizado' }, { status: 401 }) };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, first_name, last_name')
    .eq('id', user.id)
    .single();

  if (!profile || !allowed.includes(profile.role)) {
    return { ok: false, response: NextResponse.json({ error: 'Sin permisos' }, { status: 403 }) };
  }
  return { ok: true, user: { id: user.id, email: user.email }, profile };
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Convierte un valor desconocido en string recortado (o null si viene vacío). */
export function cleanStr(value: unknown, max = 200): string | null {
  if (typeof value !== 'string') return null;
  const v = value.trim().slice(0, max);
  return v.length ? v : null;
}