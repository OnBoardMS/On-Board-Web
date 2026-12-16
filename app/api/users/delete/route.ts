// app/api/users/delete/route.ts
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';

export async function POST(request: Request) {
  const { userId } = await request.json();

  const cookieStore = await cookies();
  const supabaseUser = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll() },
        setAll(cookiesToSet) {
          try { cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options)) } catch {}
        },
      },
    }
  );

  const { data: { user } } = await supabaseUser.auth.getUser();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

  const { data: profile } = await supabaseUser.from('profiles').select('role, first_name, last_name').eq('id', user.id).single();
  if (!['admin', 'developer'].includes(profile?.role || '')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 });
  }

  if (userId === user.id) {
    return NextResponse.json({ error: 'No puedes eliminarte a ti mismo' }, { status: 400 });
  }

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );

  const { data: targetProfile } = await supabaseAdmin
    .from('profiles')
    .select('first_name, last_name, email')
    .eq('id', userId)
    .single();

  const targetName = targetProfile
    ? `${targetProfile.first_name || ''} ${targetProfile.last_name || ''}`.trim() || targetProfile.email
    : userId;

  const { error } = await supabaseAdmin.auth.admin.deleteUser(userId);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const adminName = `${profile?.first_name || ''} ${profile?.last_name || ''}`.trim() || user.email;
  await supabaseAdmin.from('audit_logs').insert({
    user_id: user.id,
    user_name: adminName,
    user_role: profile?.role,
    action: 'delete',
    entity_type: 'profiles',
    entity_id: userId,
    description: `Eliminó usuario: ${targetName}`,
  });

  return NextResponse.json({ success: true });
}