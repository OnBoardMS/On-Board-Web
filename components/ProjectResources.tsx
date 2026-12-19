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
      <div className="p-4 bg-panel-bg/60 ring-1 ring-panel-line rounded-xl text-xs text-panel-muted text-center">
        Guarda el proyecto primero para poder añadir {sectionTitle.toLowerCase()}.
      </div>
    );
  }

  return (
    <div>
      <label className="block font-display text-[15px] font-semibold text-brand-cream mb-3">{sectionTitle}</label>
      <input type="file" multiple ref={fileInputRef} onChange={handleUpload} className="hidden"
        accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.rar" />

      {loading && resources.length === 0 ? (
        <div className="flex items-center justify-center py-4 text-panel-muted text-xs">
          <Loader2 className="h-4 w-4 animate-spin mr-2" /> Cargando...
        </div>
      ) : (
        <div className="flex flex-wrap gap-3">
          {resources.map(resource => {
            const isImage = resource.file_type?.includes('image');
            const isVideo = resource.file_type?.includes('video');
            return (
              <div key={resource.id} className="relative w-28 h-28 rounded-xl overflow-hidden bg-panel-bg ring-1 ring-panel-line2 shadow-card group transition-transform duration-200 ease-out hover:-translate-y-0.5">
                {isImage ? (
                  <img src={resource.file_url} alt={resource.name} className="w-full h-full object-cover" />
                ) : isVideo ? (
                  <div className="w-full h-full flex items-center justify-center"><Video className="h-8 w-8 text-blue-400" /></div>
                ) : (
                  <div className="w-full h-full flex items-center justify-center"><FileText className="h-8 w-8 text-panel-dim" /></div>
                )}

                <div className="absolute inset-0 bg-panel-bg/80 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150 flex items-center justify-center gap-1">
                  <button type="button" onClick={() => setPreview(resource)} className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-white" title="Ver" aria-label="Ver"><Eye className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => handleDownload(resource)} className="p-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-white" title="Descargar" aria-label="Descargar"><Download className="h-3.5 w-3.5" /></button>
                  {canEdit && (
                    <button type="button" onClick={() => { const input = document.createElement('input'); input.type = 'file'; input.onchange = (e) => handleReplace(resource, e as any); input.click(); }} className="p-1.5 bg-blue-500 hover:bg-blue-400 rounded-lg text-white" title="Reemplazar" aria-label="Reemplazar"><UploadCloud className="h-3.5 w-3.5" /></button>
                  )}
                </div>

                {canEdit && (
                  <button type="button" onClick={() => { setDeleteError(null); setDeleteTarget(resource); }} className="absolute top-1.5 right-1.5 p-1 bg-state-danger hover:brightness-110 rounded-full text-[#2a0f0a] shadow-lg opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity" title="Eliminar" aria-label="Eliminar"><X className="h-3 w-3" /></button>
                )}

                <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/85 to-transparent px-2 pb-1.5 pt-4">
                  <p className="text-[11px] font-medium text-white truncate">{resource.name}</p>
                </div>
              </div>
            );
          })}

          {canEdit && !uploading && (
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              aria-label="Subir archivos"
              className="w-28 h-28 bg-panel-bg/50 border border-dashed border-panel-line2 rounded-xl flex flex-col items-center justify-center gap-1 text-panel-dim hover:border-blue-400/70 hover:text-blue-400 transition-colors duration-150"
            >
              <Plus className="h-6 w-6" />
              <span className="text-[11px] font-medium">Subir</span>
            </button>
          )}

          {uploading && (
            <div className="w-28 h-28 bg-panel-bg/50 border border-dashed border-blue-400/60 rounded-xl flex flex-col items-center justify-center">
              <Loader2 className="h-6 w-6 text-blue-400 animate-spin" />
            </div>
          )}
        </div>
      )}

      {uploadError && (
        <p className="text-xs text-state-danger bg-state-danger/10 rounded-lg px-3 py-2 mt-3">{uploadError}</p>
      )}

      {!loading && resources.length === 0 && !canEdit && (
        <p className="text-sm text-panel-dim mt-1">{emptyMessage}</p>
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
        <div className="fixed inset-0 z-[100] bg-panel-bg/95 backdrop-blur-sm flex items-center justify-center p-4" style={{ animation: "panel-fade 180ms ease-out both" }} onClick={() => setPreview(null)}>
          <div className="relative max-w-5xl max-h-[90vh] w-full" onClick={e => e.stopPropagation()}>
            <button onClick={() => setPreview(null)} aria-label="Cerrar" className="absolute -top-2 -right-2 z-10 p-2 bg-panel-raised ring-1 ring-panel-line2 hover:bg-panel-hover rounded-full text-white"><X className="h-5 w-5" /></button>
            {preview.file_type?.includes('image') ? (
              <img src={preview.file_url} alt={preview.name} className="w-full h-full object-contain rounded-lg" />
            ) : preview.file_type?.includes('video') ? (
              <video src={preview.file_url} controls autoPlay className="w-full h-full max-h-[85vh] rounded-lg" />
            ) : (
              <div className="panel-modal p-12 text-center">
                <FileText className="h-14 w-14 text-panel-dim mx-auto mb-4" strokeWidth={1.6} />
                <p className="text-brand-cream font-medium mb-2">{preview.name}</p>
                <button onClick={() => handleDownload(preview)} className="panel-btn-primary mt-4"><Download className="h-4 w-4" /> Descargar</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}