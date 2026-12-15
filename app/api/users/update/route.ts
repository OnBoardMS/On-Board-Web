// app/api/users/update/route.ts
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';

export async function POST(request: Request) {
  const { userId, email, role, firstName, lastName, username, avatarUrl, password } = await request.json();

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

  const { data: profile } = await supabaseUser.from('profiles').select('role').eq('id', user.id).single();
  if (!['admin','developer','supervisor'].includes(profile?.role || '')) {
    return NextResponse.json({ error: 'Sin permisos' }, { status: 403 });
  }

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );

  // 1. Actualizar Auth (Email, Metadata y contraseña si viene)
  const authUpdate: any = {
    email,
    user_metadata: { first_name: firstName, last_name: lastName, username, role, avatar_url: avatarUrl }
  };
  if (password && password.trim().length >= 6) {
    authUpdate.password = password;
  }

  const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(userId, authUpdate);
  if (authError) return NextResponse.json({ error: authError.message }, { status: 400 });

  // 2. Actualizar tabla profiles
  const { error: profileError } = await supabaseAdmin.from('profiles').update({
    email, first_name: firstName, last_name: lastName, username, role, avatar_url: avatarUrl
  }).eq('id', userId);

  if (profileError) return NextResponse.json({ error: profileError.message }, { status: 400 });

  return NextResponse.json({ success: true });
}