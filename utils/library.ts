// utils/library.ts
// Biblioteca de recursos (tablas `library_files` y `folders`, bucket `library`): tipos y consultas del panel.
import type { SupabaseClient } from "@supabase/supabase-js";
import { libraryObjectPath, thumbPathFor } from "./libraryPaths";

export type LibraryFile = {
  id: string; name: string; file_url: string; file_type: string | null;
  size: number; folder_id: string | null; uploaded_by: string | null;
  created_at: string; updated_at: string | null;
  uploader?: { first_name: string; last_name: string };
};

export type LibraryFolder = {
  id: string; name: string; parent_folder_id: string | null;
  created_by: string | null; created_at: string; updated_at: string | null;
};

/** Lo que se arrastra o se borra: un archivo o una carpeta. */
export type LibraryTarget = { type: 'file' | 'folder'; id: string; name: string };

const LIBRARY_ROLES = ['developer', 'admin', 'supervisor'];

/** Roles que gestionan la biblioteca (subir, mover, borrar, compartir, descargar sin permiso). */
export const canManageLibrary = (role?: string | null) => !!role && LIBRARY_ROLES.includes(role);

/** Original y miniatura de un archivo en Storage (para borrarlos juntos). */
const storagePaths = (fileUrl: string) => [libraryObjectPath(fileUrl), thumbPathFor(fileUrl)].filter(Boolean);

const THUMB_MAX_PX = 480;

/**
 * Miniatura JPEG (máx. 480 px, calidad media) de una imagen, generada en el navegador.
 * Devuelve null si el navegador no puede leer el formato (p. ej. algunos SVG o HEIC).
 */
export async function createThumbnail(image: Blob): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(image);
    const scale = Math.min(1, THUMB_MAX_PX / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#0f1520'; // fondo para PNG con transparencia (JPEG no tiene alfa)
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.7));
  } catch {
    return null;
  }
}

/** Sube la miniatura de un archivo. Si falla, el archivo sigue bien: solo se verá sin miniatura. */
async function uploadThumbnail(supabase: SupabaseClient, fileUrl: string, image: Blob) {
  const thumb = await createThumbnail(image);
  const path = thumbPathFor(fileUrl);
  if (!thumb || !path) return false;
  const { error } = await supabase.storage.from('library').upload(path, thumb, { contentType: 'image/jpeg' });
  return !error;
}

/**
 * Genera la miniatura que falta de una imagen subida antes de existir las miniaturas
 * (la descarga desde su URL firmada). Solo la puede subir quien gestiona la biblioteca.
 */
export async function backfillThumbnail(supabase: SupabaseClient, file: LibraryFile, originalUrl: string) {
  try {
    const res = await fetch(originalUrl);
    if (!res.ok) return false;
    return await uploadThumbnail(supabase, file.file_url, await res.blob());
  } catch {
    return false;
  }
}

export async function getFolder(supabase: SupabaseClient, id: string) {
  const { data } = await supabase.from('folders').select('*').eq('id', id).single();
  return (data as LibraryFolder | null) ?? null;
}

/** Carpetas y archivos de una carpeta (o de la raíz), filtrados por nombre si hay búsqueda. */
export async function listLibrary(supabase: SupabaseClient, folderId: string | null, search: string) {
  let folderQuery = supabase.from('folders').select('*').order('name');
  folderQuery = folderId ? folderQuery.eq('parent_folder_id', folderId) : folderQuery.is('parent_folder_id', null);
  if (search) folderQuery = folderQuery.ilike('name', `%${search}%`);

  let fileQuery = supabase.from('library_files').select('*, uploader:profiles(first_name, last_name)').order('created_at', { ascending: false });
  fileQuery = folderId ? fileQuery.eq('folder_id', folderId) : fileQuery.is('folder_id', null);
  if (search) fileQuery = fileQuery.ilike('name', `%${search}%`);

  const [{ data: folders }, { data: files }] = await Promise.all([folderQuery, fileQuery]);
  return {
    folders: (folders as LibraryFolder[] | null) ?? null,
    files: (files as LibraryFile[] | null) ?? null,
  };
}

/** Sube un archivo al bucket y crea su fila. Lanza el error si algo falla. */
export async function uploadLibraryFile(
  supabase: SupabaseClient,
  file: File, name: string, folderId: string | null, userId: string | undefined
) {
  const fileExt = file.name.split('.').pop();
  const filePath = `${Math.random()}.${fileExt}`;
  const { error: uploadError } = await supabase.storage.from('library').upload(filePath, file, { upsert: true });
  if (uploadError) throw uploadError;
  const { data: urlData } = supabase.storage.from('library').getPublicUrl(filePath);
  const { error: dbError } = await supabase.from('library_files').insert({
    name, file_url: urlData.publicUrl, file_type: file.type, size: file.size,
    uploaded_by: userId, folder_id: folderId,
    updated_at: new Date().toISOString(),
  });
  if (dbError) throw dbError;
  if (file.type.includes('image')) await uploadThumbnail(supabase, urlData.publicUrl, file);
}

export async function createFolder(supabase: SupabaseClient, name: string, parentId: string | null, userId: string | undefined) {
  const { error } = await supabase.from('folders').insert({ name, created_by: userId, parent_folder_id: parentId });
  return { error };
}

/** Borra un archivo (Storage + fila). Lanza el error si la fila no se pudo borrar. */
export async function deleteLibraryFile(supabase: SupabaseClient, file: LibraryFile | undefined, id: string) {
  const paths = file ? storagePaths(file.file_url) : [];
  if (paths.length > 0) await supabase.storage.from('library').remove(paths);
  const { error } = await supabase.from('library_files').delete().eq('id', id);
  if (error) throw error;
}

/** Borra una carpeta: primero los objetos de Storage de todos sus archivos (también en subcarpetas), luego la carpeta. */
export async function deleteFolderTree(supabase: SupabaseClient, folderId: string) {
  const getAllFiles = async (fId: string): Promise<LibraryFile[]> => {
    const { data: fs } = await supabase.from('library_files').select('*').eq('folder_id', fId);
    const { data: sub } = await supabase.from('folders').select('*').eq('parent_folder_id', fId);
    let all = (fs || []) as LibraryFile[];
    for (const s of (sub || []) as LibraryFolder[]) all = all.concat(await getAllFiles(s.id));
    return all;
  };
  const allFiles = await getAllFiles(folderId);
  const paths = allFiles.flatMap(f => storagePaths(f.file_url));
  if (paths.length > 0) await supabase.storage.from('library').remove(paths);
  const { error } = await supabase.from('folders').delete().eq('id', folderId);
  if (error) throw error;
}

export async function moveFile(supabase: SupabaseClient, id: string, folderId: string | null) {
  const { error } = await supabase.from('library_files').update({ folder_id: folderId }).eq('id', id);
  return { error };
}

export async function moveFolder(supabase: SupabaseClient, id: string, parentId: string | null) {
  const { error } = await supabase.from('folders').update({ parent_folder_id: parentId }).eq('id', id);
  return { error };
}

/** URLs firmadas de un archivo (el bucket es privado: file_url ya no sirve para verlo). */
export type SignedFileUrls = { url?: string; download_url?: string; thumb_url?: string };

/**
 * URLs firmadas de varios archivos. Todos reciben la miniatura (thumb_url) de las imágenes;
 * solo developer/admin/supervisor reciben además el original (url, download_url).
 */
export async function fetchSignedUrls(ids: string[]): Promise<Record<string, SignedFileUrls>> {
  if (ids.length === 0) return {};
  const res = await fetch('/api/library/signed-urls', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids }),
  });
  const json = await res.json().catch(() => null);
  return res.ok && json?.urls ? json.urls : {};
}

/**
 * Pide al servidor la descarga de un archivo. Quien gestiona la biblioteca la obtiene siempre;
 * el resto, solo con una solicitud aprobada sin usar (el servidor la marca como usada).
 */
export async function fetchDownloadUrl(fileId: string): Promise<{ status: 'ok'; url: string } | { status: 'not_approved' } | { error: string }> {
  const res = await fetch('/api/library/download', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fileId }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json) return { error: json?.error || 'No se pudo preparar la descarga' };
  return json;
}

/**
 * Inicia la descarga (URL firmada con ?download=: el servidor responde como adjunto, así que
 * no se sale de la página). Sin pestaña nueva para que el navegador no la bloquee como popup.
 */
export function triggerDownload(url: string) {
  const link = document.createElement('a');
  link.href = url;
  link.click();
}

/**
 * Solicitud de descarga para quien no gestiona la biblioteca (cuando el servidor dice que no tiene
 * una aprobada; ver fetchDownloadUrl):
 * - 'pending': ya hay una solicitud pendiente.
 * - 'requested': se creó la solicitud y se avisó a los admins.
 * - { error }: no se pudo crear la solicitud.
 */
export async function requestDownload(
  supabase: SupabaseClient, file: LibraryFile, userId: string, requesterName: string
): Promise<'pending' | 'requested' | { error: string }> {
  const { data: pending } = await supabase
    .from('download_requests').select('*')
    .eq('file_id', file.id).eq('user_id', userId)
    .eq('status', 'pending').limit(1).maybeSingle();
  if (pending) return 'pending';

  const { error: insertError } = await supabase.from('download_requests').insert([{
    file_id: file.id, user_id: userId, status: 'pending',
  }]);
  if (insertError) return { error: insertError.message };

  const { data: admins } = await supabase.from('profiles').select('id').in('role', LIBRARY_ROLES);
  if (admins && admins.length > 0) {
    await supabase.from('notifications').insert(
      admins.map(a => ({
        user_id: a.id, title: 'Solicitud de descarga',
        message: `${requesterName} solicita descargar "${file.name}"`,
        link: '/panel/permissions',
      }))
    );
  }
  return 'requested';
}
