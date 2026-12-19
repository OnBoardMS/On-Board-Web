// app/api/library/signed-urls/route.ts
// URLs firmadas de archivos de la biblioteca:
// - developer/admin/supervisor: original (ver y descargar) + miniatura.
// - el resto: solo la miniatura de las imágenes (para saber qué piden, sin acceso al original).
import { NextResponse } from 'next/server';
import { requireRole, getSupabaseAdmin, VALID_ROLES } from '@/utils/supabase/api-auth';
import { signLibraryFiles, PANEL_URL_SECONDS } from '@/utils/library-server';

const UUID_RE = /^[0-9a-f-]{36}$/i;
const MANAGERS = ['developer', 'admin', 'supervisor'];

export async function POST(request: Request) {
  const auth = await requireRole([...VALID_ROLES]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const ids = Array.isArray(body?.ids) ? (body.ids as unknown[]).filter((id): id is string => typeof id === 'string' && UUID_RE.test(id)) : [];
  if (ids.length === 0) return NextResponse.json({ urls: {} });
  if (ids.length > 200) return NextResponse.json({ error: 'Demasiados archivos' }, { status: 400 });

  const admin = getSupabaseAdmin();
  const { data: files, error } = await admin.from('library_files').select('id, name, file_url, file_type').in('id', ids);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  const isManager = MANAGERS.includes(auth.profile.role);
  const urls = await signLibraryFiles(admin, files ?? [], PANEL_URL_SECONDS, { originals: isManager, thumbs: true });
  return NextResponse.json({ urls });
}
