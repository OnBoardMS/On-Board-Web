// components/ProjectResources.tsx
"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { createClient } from "@/utils/supabase/client";
import ConfirmDialog from "@/components/ConfirmDialog";
import { UploadCloud, X, Loader2, Download, FileText, Image as ImageIcon, Video, Trash2, Eye, Plus } from "lucide-react";

type Resource = {
  id: string; project_id: string; name: string; file_url: string;
  file_type: string | null; file_size: number | null;
  storage_path: string; created_at: string; resource_type: string;
};

interface Props {
  projectId: string | null;
  type: 'support' | 'work';
  canEdit: boolean;
}

export function ProjectResources({ projectId, type, canEdit }: Props) {
  const [resources, setResources] = useState<Resource[]>([]);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [preview, setPreview] = useState<Resource | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Resource | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const supabase = useMemo(() => createClient(), []);

  const fetchResources = useCallback(async () => {
    if (!projectId) { setResources([]); return; }
    setLoading(true);
    const { data } = await supabase
      .from('project_resources')
      .select('*')
      .eq('project_id', projectId)
      .eq('resource_type', type)
      .order('created_at', { ascending: true });
    if (data) setResources(data as Resource[]);
    setLoading(false);
  }, [projectId, type, supabase]);

  useEffect(() => { fetchResources(); }, [fetchResources]);

  useEffect(() => {
    if (!projectId) return;
    const channel = supabase
      .channel(`resources-${projectId}-${type}-${Math.random().toString(36).substring(7)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'project_resources', filter: `project_id=eq.${projectId}` }, () => fetchResources())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [projectId, type, supabase, fetchResources]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !projectId) return;

    setUploading(true);
    setUploadError(null);
    const filesArray = Array.from(files);
    const failed: string[] = [];

    for (const file of filesArray) {
      const fileExt = file.name.split('.').pop();
      const storagePath = `${projectId}/${Math.random()}.${fileExt}`;
      const { error: storageError } = await supabase.storage.from('project_resources').upload(storagePath, file);
      if (storageError) { failed.push(file.name); continue; }
      const { data } = supabase.storage.from('project_resources').getPublicUrl(storagePath);
      const { error: dbError } = await supabase.from('project_resources').insert([{
        project_id: projectId,
        resource_type: type,
        name: file.name, file_url: data.publicUrl,
        file_type: file.type, file_size: file.size, storage_path: storagePath,
      }]);
      if (dbError) {
        failed.push(file.name);
        // Sin fila no se ve en la lista: se quita el archivo para no dejarlo huérfano
        await supabase.storage.from('project_resources').remove([storagePath]);
      }
    }
    if (failed.length > 0) setUploadError(`No se pudo subir: ${failed.join(', ')}`);

    e.target.value = '';
    setUploading(false);
    fetchResources();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);
    // Primero la fila: si la BD no deja borrar, el archivo de Storage se conserva
    const { error } = await supabase.from('project_resources').delete().eq('id', deleteTarget.id);
    if (error) {
      setDeleteError("No se pudo eliminar: " + error.message);
      setIsDeleting(false);
      return;
    }
    await supabase.storage.from('project_resources').remove([deleteTarget.storage_path]);
    setIsDeleting(false);
    setDeleteTarget(null);
    fetchResources();
  };

  const handleReplace = async (resource: Resource, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fileExt = file.name.split('.').pop();
    const newPath = `${resource.project_id}/${Math.random()}.${fileExt}`;
    setUploadError(null);
    // Si la subida o el cambio de la fila fallan, se conserva el archivo original
    const { error: storageError } = await supabase.storage.from('project_resources').upload(newPath, file);
    if (storageError) { setUploadError(`No se pudo reemplazar "${resource.name}": ${storageError.message}`); return; }
    const { data } = supabase.storage.from('project_resources').getPublicUrl(newPath);
    const { error: dbError } = await supabase.from('project_resources').update({
      name: file.name, file_url: data.publicUrl, file_type: file.type,
      file_size: file.size, storage_path: newPath,
    }).eq('id', resource.id);
    if (dbError) {
      await supabase.storage.from('project_resources').remove([newPath]);
      setUploadError(`No se pudo reemplazar "${resource.name}": ${dbError.message}`);
      return;
    }
    await supabase.storage.from('project_resources').remove([resource.storage_path]);
    fetchResources();
    e.target.value = '';
  };

  const handleDownload = (resource: Resource) => {
    const link = document.createElement('a');
    link.href = resource.file_url; link.download = resource.name; link.target = '_blank';
    link.click();
  };

  const sectionTitle = type === 'support' ? 'Recursos de apoyo' : 'Trabajos realizados';
  const emptyMessage = type === 'support'
    ? (canEdit ? 'Sube imágenes, videos o archivos de apoyo para el equipo.' : 'No hay recursos de apoyo disponibles.')
    : (canEdit ? 'Sube tu trabajo terminado para revisión.' : 'Aún no hay trabajos realizados.');

  if (!projectId) {
    return (
      <div className="p-4 bg-[#070a12] border border-white/10 rounded-xl text-xs text-gray-500 text-center">
        Guarda el proyecto primero para poder añadir {sectionTitle.toLowerCase()}.
      </div>
    );
  }

  return (
    <div>
      <label className="block text-sm text-gray-400 mb-2">{sectionTitle}</label>
      <input type="file" multiple ref={fileInputRef} onChange={handleUpload} className="hidden"
        accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.rar" />

      {loading && resources.length === 0 ? (
        <div className="flex items-center justify-center py-4 text-gray-500 text-xs">
          <Loader2 className="h-4 w-4 animate-spin mr-2" /> Cargando...
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          {resources.map(resource => {
            const isImage = resource.file_type?.includes('image');
            const isVideo = resource.file_type?.includes('video');
            return (
              <div key={resource.id} className="relative w-24 h-24 rounded-lg overflow-hidden bg-[#070a12] border border-white/10 group">
                {isImage ? (
                  <img src={resource.file_url} alt={resource.name} className="w-full h-full object-cover" />
                ) : isVideo ? (
                  <div className="w-full h-full flex items-center justify-center"><Video className="h-8 w-8 text-blue-400" /></div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center"><FileText className="h-8 w-8 text-gray-500" /></div>
                )}

                <div className="absolute inset-0 bg-black/70 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1">
                  <button type="button" onClick={() => setPreview(resource)} className="p-1.5 bg-white/10 hover:bg-white/20 rounded-md text-white" title="Ver"><Eye className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => handleDownload(resource)} className="p-1.5 bg-white/10 hover:bg-white/20 rounded-md text-white" title="Descargar"><Download className="h-3.5 w-3.5" /></button>
                  {canEdit && (
                    <button type="button" onClick={() => { const input = document.createElement('input'); input.type = 'file'; input.onchange = (e) => handleReplace(resource, e as any); input.click(); }} className="p-1.5 bg-blue-500/80 hover:bg-blue-500 rounded-md text-white" title="Reemplazar"><UploadCloud className="h-3.5 w-3.5" /></button>
                  )}
                </div>

                {canEdit && (
                  <button type="button" onClick={() => { setDeleteError(null); setDeleteTarget(resource); }} className="absolute top-1 right-1 p-1 bg-red-500 hover:bg-red-600 rounded-full text-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity" title="Eliminar"><X className="h-3 w-3" /></button>
                )}

                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-1.5">
                  <p className="text-[10px] text-white truncate">{resource.name}</p>
                </div>
              </div>
            );
          })}

          {canEdit && !uploading && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-24 h-24 bg-[#070a12] border-2 border-dashed border-white/10 rounded-lg flex flex-col items-center justify-center hover:border-blue-500 transition-colors"
            >
              <Plus className="h-6 w-6 text-gray-500" />
            </button>
          )}

          {uploading && (
            <div className="w-24 h-24 bg-[#070a12] border-2 border-dashed border-blue-500/50 rounded-lg flex flex-col items-center justify-center">
              <Loader2 className="h-6 w-6 text-blue-500 animate-spin" />
            </div>
          )}
        </div>
      )}

      {uploadError && (
        <p className="text-xs text-red-400 bg-red-500/10 rounded-lg px-3 py-2 mt-2">{uploadError}</p>
      )}

      {!loading && resources.length === 0 && !canEdit && (
        <p className="text-xs text-gray-500 mt-2">{emptyMessage}</p>
      )}

      {deleteTarget && (
        <ConfirmDialog
          title="¿Eliminar archivo?"
          message={<>Se borrará <span className="text-brand-cream">{deleteTarget.name}</span>. Esta acción no se puede deshacer.</>}
          isProcessing={isDeleting}
          error={deleteError}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
      )}

      {preview && (
        <div className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setPreview(null)}>
          <div className="relative max-w-5xl max-h-[90vh] w-full" onClick={e => e.stopPropagation()}>
            <button onClick={() => setPreview(null)} className="absolute -top-2 -right-2 z-10 p-2 bg-white/10 hover:bg-white/20 rounded-full text-white"><X className="h-5 w-5" /></button>
            {preview.file_type?.includes('image') ? (
              <img src={preview.file_url} alt={preview.name} className="w-full h-full object-contain rounded-lg" />
            ) : preview.file_type?.includes('video') ? (
              <video src={preview.file_url} controls autoPlay className="w-full h-full max-h-[85vh] rounded-lg" />
            ) : (
              <div className="bg-[#19212f] rounded-2xl p-12 text-center">
                <FileText className="h-16 w-16 text-gray-500 mx-auto mb-4" />
                <p className="text-brand-cream font-medium mb-2">{preview.name}</p>
                <button onClick={() => handleDownload(preview)} className="mt-4 inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl text-sm font-medium"><Download className="h-4 w-4" /> Descargar</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}