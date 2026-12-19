// utils/library-server.ts
// Solo servidor (rutas /api): URLs firmadas del bucket `library`, que pasará a ser privado.
import type { SupabaseClient } from '@supabase/supabase-js';
import { libraryObjectPath, thumbPathFor } from './libraryPaths';

export { libraryObjectPath };

/** Duración de las URLs firmadas del panel (las miniaturas se vuelven a firmar al recargar la vista). */
export const PANEL_URL_SECONDS = 60 * 60;

/** Nombre con extensión para la descarga ("Logo final" + ".png"). */
export function downloadName(name: string, fileUrl: string) {
  const ext = libraryObjectPath(fileUrl).split('.').pop();
  return ext && !name.toLowerCase().endsWith(`.${ext.toLowerCase()}`) ? `${name}.${ext}` : name;
}

/** La misma URL firmada, pero el navegador la descarga con ese nombre en vez de abrirla. */
export const asDownloadUrl = (signedUrl: string, name: string) =>
  `${signedUrl}${signedUrl.includes('?') ? '&' : '?'}download=${encodeURIComponent(name)}`;

/** Firma varias rutas de una vez. Las que no existen (p. ej. una miniatura aún sin generar) se omiten. */
async function signPaths(admin: SupabaseClient, paths: string[], seconds: number) {
  const urlByPath = new Map<string, string>();
  const unique = Array.from(new Set(paths.filter(Boolean)));
  if (unique.length === 0) return urlByPath;
  const { data, error } = await admin.storage
    .from('library')
    .createSignedUrls(unique, Math.max(1, Math.floor(seconds)));
  if (error || !data) return urlByPath;
  data.forEach(signed => { if (signed.path && signed.signedUrl) urlByPath.set(signed.path, signed.signedUrl); });
  return urlByPath;
}

type FileRow = { id: string; name: string; file_url: string; file_type?: string | null };
export type SignedFile = { url?: string; download_url?: string; thumb_url?: string };

/**
 * URLs firmadas por archivo: { [id]: { url, download_url, thumb_url } }.
 * - originals: original para ver (url) y para descargar (download_url).
 * - thumbs: miniatura de las imágenes (thumb_url), si ya existe.
 */
export async function signLibraryFiles(
  admin: SupabaseClient, files: FileRow[], seconds: number,
  { originals = true, thumbs = false }: { originals?: boolean; thumbs?: boolean } = {},
) {
  const isImage = (f: FileRow) => !!f.file_type?.includes('image');
  const urls = await signPaths(admin, [
    ...(originals ? files.map(f => libraryObjectPath(f.file_url)) : []),
    ...(thumbs ? files.filter(isImage).map(f => thumbPathFor(f.file_url)) : []),
  ], seconds);

  const result: Record<string, SignedFile> = {};
  for (const file of files) {
    const entry: SignedFile = {};
    const url = originals ? urls.get(libraryObjectPath(file.file_url)) : undefined;
    if (url) {
      entry.url = url;
      entry.download_url = asDownloadUrl(url, downloadName(file.name, file.file_url));
    }
    const thumb = thumbs && isImage(file) ? urls.get(thumbPathFor(file.file_url)) : undefined;
    if (thumb) entry.thumb_url = thumb;
    if (Object.keys(entry).length > 0) result[file.id] = entry;
  }
  return result;
}
