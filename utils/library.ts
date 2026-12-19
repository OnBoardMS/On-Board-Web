// utils/library.ts
// Biblioteca de recursos (tablas `library_files` y `folders`, bucket `library`): tipos y consultas del panel.
import type { SupabaseClient } from "@supabase/supabase-js";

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

/** Nombre del objeto en Storage a partir de su URL pública. */
const storagePath = (fileUrl: string) => fileUrl.split('/').pop();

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
}

export async function createFolder(supabase: SupabaseClient, name: string, parentId: string | null, userId: string | undefined) {
  const { error } = await supabase.from('folders').insert({ name, created_by: userId, parent_folder_id: parentId });
  return { error };
}

/** Borra un archivo (Storage + fila). Lanza el error si la fila no se pudo borrar. */
export async function deleteLibraryFile(supabase: SupabaseClient, file: LibraryFile | undefined, id: string) {
  const path = file && storagePath(file.file_url);
  if (path) await supabase.storage.from('library').remove([path]);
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
  const paths = allFiles.map(f => storagePath(f.file_url)).filter(Boolean) as string[];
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

/** Dispara la descarga del archivo en el navegador. */
export function triggerDownload(file: LibraryFile) {
  const link = document.createElement('a');
  link.href = file.file_url; link.download = file.name; link.target = '_blank';
  link.click();
}

/**
 * Flujo de descarga para quien no gestiona la biblioteca:
 * - 'used': tenía una solicitud aprobada sin usar → se marca usada (el que llama descarga).
 * - 'pending': ya hay una solicitud pendiente.
 * - 'requested': se creó la solicitud y se avisó a los admins.
 * - { error }: no se pudo crear la solicitud.
 */
export async function requestDownload(
  supabase: SupabaseClient, file: LibraryFile, userId: string, requesterName: string
): Promise<'used' | 'pending' | 'requested' | { error: string }> {
  const { data: approvedRequest } = await supabase
    .from('download_requests').select('*')
    .eq('file_id', file.id).eq('user_id', userId)
    .eq('status', 'approved').is('used_at', null)
    .limit(1).maybeSingle();

  if (approvedRequest) {
    await supabase.from('download_requests').update({
      status: 'used', used_at: new Date().toISOString(),
    }).eq('id', approvedRequest.id);
    return 'used';
  }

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
