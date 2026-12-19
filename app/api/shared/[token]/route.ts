// app/api/shared/[token]/route.ts
// Contenido de un enlace compartido (público). Valida el enlace con get_shared_content y
// reemplaza las URLs de los archivos por URLs firmadas que caducan, como mucho, con el enlace.
import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/utils/supabase/api-auth';
import { signLibraryFiles, PANEL_URL_SECONDS } from '@/utils/library-server';

const UUID_RE = /^[0-9a-f-]{36}$/i;

export async function GET(request: Request, { params }: { params: { token: string } }) {
  const token = typeof params.token === 'string' ? params.token.slice(0, 100) : '';
  const folderParam = new URL(request.url).searchParams.get('folder');
  const folderId = folderParam && UUID_RE.test(folderParam) ? folderParam : null;
  if (!token) return NextResponse.json({ error: 'invalid_or_expired' });

  const admin = getSupabaseAdmin();
  const { data, error } = await admin.rpc('get_shared_content', { p_token: token, p_folder_id: folderId });
  if (error || !data) return NextResponse.json({ error: 'connection_error' });
  if ('error' in data) return NextResponse.json(data);

  // La URL firmada no dura más que el propio enlace
  const { data: link } = await admin.from('shared_links').select('expires_at').eq('token', token).maybeSingle();
  const secondsLeft = link ? (new Date(link.expires_at).getTime() - Date.now()) / 1000 : 0;
  const seconds = Math.min(PANEL_URL_SECONDS, secondsLeft);
  if (seconds <= 0) return NextResponse.json({ error: 'invalid_or_expired' });

  const files: any[] = data.type === 'file' ? [data.file] : data.files;
  const signed = await signLibraryFiles(admin, files, seconds);
  const withUrls = (f: any) => ({
    ...f,
    file_url: signed[f.id]?.url ?? null,
    download_url: signed[f.id]?.download_url ?? null,
  });

  const result = data.type === 'file'
    ? { ...data, file: withUrls(data.file) }
    : { ...data, files: data.files.map(withUrls) };
  return NextResponse.json(result, { headers: { 'Cache-Control': 'no-store' } });
}
