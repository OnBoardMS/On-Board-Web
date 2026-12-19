// app/api/library/download/route.ts
// Descarga de un archivo de la biblioteca:
// - developer/admin/supervisor: siempre.
// - el resto: solo con una solicitud aprobada y sin usar, que aquí se marca como usada.
//   (Antes esa comprobación se hacía en el navegador y con la URL pública se podía saltar.)
import { NextResponse } from 'next/server';
import { requireRole, getSupabaseAdmin, VALID_ROLES } from '@/utils/supabase/api-auth';
import { signLibraryFiles } from '@/utils/library-server';

const UUID_RE = /^[0-9a-f-]{36}$/i;
const MANAGERS = ['developer', 'admin', 'supervisor'];
const DOWNLOAD_URL_SECONDS = 60; // solo para iniciar la descarga

export async function POST(request: Request) {
  const auth = await requireRole([...VALID_ROLES]);
  if (!auth.ok) return auth.response;

  const body = await request.json().catch(() => null);
  const fileId = typeof body?.fileId === 'string' && UUID_RE.test(body.fileId) ? body.fileId : null;
  if (!fileId) return NextResponse.json({ error: 'Solicitud inválida' }, { status: 400 });

  const admin = getSupabaseAdmin();
  const { data: file } = await admin.from('library_files').select('id, name, file_url').eq('id', fileId).single();
  if (!file) return NextResponse.json({ error: 'Archivo no encontrado' }, { status: 404 });

  if (!MANAGERS.includes(auth.profile.role)) {
    const { data: approved } = await admin
      .from('download_requests').select('id')
      .eq('file_id', fileId).eq('user_id', auth.user.id)
      .eq('status', 'approved').is('used_at', null)
      .limit(1).maybeSingle();
    if (!approved) return NextResponse.json({ status: 'not_approved' });

    // Se marca usada solo si sigue sin usar (evita dos descargas con la misma aprobación)
    const { data: used } = await admin
      .from('download_requests')
      .update({ status: 'used', used_at: new Date().toISOString() })
      .eq('id', approved.id).is('used_at', null)
      .select('id');
    if (!used || used.length === 0) return NextResponse.json({ status: 'not_approved' });
  }

  const signed = await signLibraryFiles(admin, [file], DOWNLOAD_URL_SECONDS);
  const url = signed[file.id]?.download_url;
  if (!url) return NextResponse.json({ error: 'No se pudo preparar la descarga' }, { status: 500 });
  return NextResponse.json({ status: 'ok', url });
}
