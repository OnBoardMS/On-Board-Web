import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';

export async function POST(request: Request) {
  const { email, password, role, firstName, lastName, username, avatarUrl } = await request.json();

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
  if (profile?.role !== 'admin') return NextResponse.json({ error: 'Solo administradores' }, { status: 403 });

  const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { autoRefreshToken: false, persistSession: false } }
  );

  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { 
      first_name: firstName,
      last_name: lastName,
      username: username,
      role: role,
      avatar_url: avatarUrl // <-- GUARDAMOS LA FOTO AQUÍ
    }
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  // Forzamos la creación del perfil con la foto incluida
  await supabaseAdmin.from('profiles').upsert({
    id: data.user.id,
    email: email,
    first_name: firstName,
    last_name: lastName,
    username: username,
    role: role,
    avatar_url: avatarUrl // <-- GUARDAMOS LA FOTO EN LA TABLA
  });

  return NextResponse.json({ success: true, user: data.user });
}