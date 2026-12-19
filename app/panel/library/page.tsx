// app/panel/library/page.tsx
"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import { useSearchParams } from "next/navigation";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { useRealtimeRefetch } from "@/hooks/useRealtimeRefetch";
import { FileViewerModal, ViewerResource } from "@/components/FileViewerModal";
import { ShareLinkModal } from "@/components/ShareLinkModal";
import FolderCard from "@/components/library/FolderCard";
import FileCard from "@/components/library/FileCard";
import FolderFormModal from "@/components/library/FolderFormModal";
import UploadModal, { type UploadItem } from "@/components/library/UploadModal";
import DeleteLibraryDialog from "@/components/library/DeleteLibraryDialog";
import {
  canManageLibrary, getFolder, listLibrary, uploadLibraryFile, createFolder,
  deleteLibraryFile, deleteFolderTree, moveFile, moveFolder, triggerDownload, requestDownload,
  fetchSignedUrls, fetchDownloadUrl, backfillThumbnail, type SignedFileUrls,
  type LibraryFile, type LibraryFolder, type LibraryTarget,
} from "@/utils/library";
import { Plus, FolderPlus, Search, ArrowLeft, Loader2 } from "lucide-react";

export default function LibraryPage() {
  const supabase = useMemo(() => createClient(), []);
  const { user, profile } = useSession();
  const searchParams = useSearchParams();
  const folderParam = searchParams.get('folder');

  const canManage = canManageLibrary(profile?.role);

  const [files, setFiles] = useState<LibraryFile[]>([]);
  const [folders, setFolders] = useState<LibraryFolder[]>([]);
  const [currentFolder, setCurrentFolder] = useState<LibraryFolder | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isFolderOpen, setIsFolderOpen] = useState(false);
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<LibraryTarget | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [shareTarget, setShareTarget] = useState<LibraryTarget | null>(null);

  const [hoverFolder, setHoverFolder] = useState<string | null>(null);
  const [isMoving, setIsMoving] = useState(false);

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  // El bucket es privado: miniaturas y visor usan URLs firmadas (solo quien gestiona la biblioteca)
  const [signedUrls, setSignedUrls] = useState<Record<string, SignedFileUrls>>({});

  // Enlace directo a una carpeta (?folder=id)
  useEffect(() => {
    if (!folderParam) return;
    getFolder(supabase, folderParam).then(folder => { if (folder) setCurrentFolder(folder); });
  }, [folderParam, supabase]);

  const fetchData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);
    const data = await listLibrary(supabase, currentFolder?.id ?? null, searchQuery);
    if (data.folders) setFolders(data.folders);
    if (data.files) setFiles(data.files);
    setLoading(false);
  }, [supabase, currentFolder, searchQuery]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // URLs firmadas: todos reciben las miniaturas; quien gestiona, también el original.
  // Solo se piden las que faltan (así no parpadean con cada cambio en tiempo real); pasados
  // 50 min, o si cambia el permiso, se vuelven a firmar todas, porque caducan a la hora.
  const signedAtRef = useRef(0);
  const signedAsManagerRef = useRef<boolean | null>(null);
  const requestedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!profile || files.length === 0) return;
    const stale = Date.now() - signedAtRef.current > 50 * 60 * 1000 || signedAsManagerRef.current !== canManage;
    if (stale) requestedRef.current = new Set();
    const ids = files.map(f => f.id).filter(id => !requestedRef.current.has(id));
    if (ids.length === 0) return;
    ids.forEach(id => requestedRef.current.add(id));
    if (stale) { signedAtRef.current = Date.now(); signedAsManagerRef.current = canManage; }
    // Sin cancelar: los ids ya quedaron marcados como pedidos, la respuesta siempre se guarda
    fetchSignedUrls(ids).then(urls => setSignedUrls(prev => (stale ? urls : { ...prev, ...urls })));
  }, [profile, canManage, files]);

  // Imágenes subidas antes de existir las miniaturas: quien gestiona las genera al verlas
  // (una vez por archivo y sesión). Los demás las verán la próxima vez que carguen la carpeta.
  const backfilledRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!canManage) return;
    const missing = files.filter(f =>
      f.file_type?.includes('image') && signedUrls[f.id]?.url && !signedUrls[f.id]?.thumb_url && !backfilledRef.current.has(f.id)
    );
    if (missing.length === 0) return;
    missing.forEach(f => backfilledRef.current.add(f.id));
    (async () => {
      for (const f of missing) await backfillThumbnail(supabase, f, signedUrls[f.id].url as string);
    })();
  }, [canManage, files, signedUrls, supabase]);

  // Tiempo real: si otro usuario sube, mueve o borra algo, la vista se actualiza.
  useRealtimeRefetch("library", [{ table: "library_files" }, { table: "folders" }], () => fetchData(false));

  const handleBack = async () => {
    if (!currentFolder) return;
    if (currentFolder.parent_folder_id) {
      const parent = await getFolder(supabase, currentFolder.parent_folder_id);
      if (parent) setCurrentFolder(parent);
    } else {
      setCurrentFolder(null);
    }
  };

  const handleUpload = async (items: UploadItem[]) => {
    setUploading(true);
    setUploadProgress(10);
    let successCount = 0;
    try {
      for (const item of items) {
        await uploadLibraryFile(supabase, item.file, item.name, currentFolder?.id ?? null, user?.id);
        successCount++;
        setUploadProgress(Math.round((successCount / items.length) * 100));
      }
      setTimeout(() => {
        setToast({ message: `${successCount} archivo(s) subido(s)`, type: 'success' });
        setIsUploadOpen(false);
        setUploadProgress(0);
        fetchData(false);
      }, 500);
    } catch (error: any) {
      setToast({ message: 'Error: ' + error.message, type: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const handleCreateFolder = async (name: string) => {
    setIsCreatingFolder(true);
    const { error } = await createFolder(supabase, name, currentFolder?.id ?? null, user?.id);
    if (!error) {
      setToast({ message: 'Carpeta creada', type: 'success' });
      setIsFolderOpen(false);
      fetchData(false);
    } else setToast({ message: error.message, type: 'error' });
    setIsCreatingFolder(false);
  };

  const handleDownload = async (file: LibraryFile) => {
    if (!user) return;
    if (canManage) {
      const result = await fetchDownloadUrl(file.id);
      if ('url' in result) triggerDownload(result.url);
      else setToast({ message: 'Error: ' + ('error' in result ? result.error : 'No se pudo descargar'), type: 'error' });
      return;
    }

    setToast({
      message: 'Tu descarga está siendo verificada por los administradores. Espera la respuesta, será enviada a notificaciones.',
      type: 'success'
    });

    // El servidor comprueba si hay una solicitud aprobada (y la marca como usada)
    const result = await fetchDownloadUrl(file.id);
    if ('url' in result) {
      triggerDownload(result.url);
      setToast({ message: 'Descarga iniciada', type: 'success' });
      return;
    }
    if ('error' in result) {
      setToast({ message: 'Error: ' + result.error, type: 'error' });
      return;
    }

    requestDownload(supabase, file, user.id, profile?.first_name || 'Un usuario')
      .then(result => {
        if (result === 'pending') {
          setToast({ message: 'Ya tienes una solicitud pendiente para este archivo', type: 'error' });
        } else if (typeof result === 'object') {
          setToast({ message: 'Error al crear solicitud: ' + result.error, type: 'error' });
        }
      })
      .catch(err => console.error('Error en flujo de descarga:', err));
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.type === 'file') {
        await deleteLibraryFile(supabase, files.find(f => f.id === deleteTarget.id), deleteTarget.id);
      } else {
        await deleteFolderTree(supabase, deleteTarget.id);
      }
      setToast({ message: 'Eliminado', type: 'success' });
      fetchData(false);
    } catch (error: any) {
      setToast({ message: 'Error: ' + error.message, type: 'error' });
    } finally {
      setIsDeleting(false);
      setDeleteTarget(null);
    }
  };

  const handleDragStart = (e: React.DragEvent, type: 'file' | 'folder', id: string) => {
    if (!canManage) { e.preventDefault(); return; }
    e.dataTransfer.setData('type', type);
    e.dataTransfer.setData('id', id);
  };

  const handleDrop = async (e: React.DragEvent, targetFolderId: string | null) => {
    e.preventDefault(); e.stopPropagation();
    if (!canManage) return;
    const type = e.dataTransfer.getData('type');
    const id = e.dataTransfer.getData('id');
    setHoverFolder(null);

    if (type === 'file' && id) {
      if (!currentFolder && !targetFolderId) return;
      if (currentFolder?.id === targetFolderId) return;
      setIsMoving(true);
      const { error } = await moveFile(supabase, id, targetFolderId);
      setIsMoving(false);
      if (error) { setToast({ message: 'Error: ' + error.message, type: 'error' }); return; }
      setToast({ message: 'Archivo movido', type: 'success' });
      fetchData(false);
    } else if (type === 'folder' && id) {
      if (id === targetFolderId) return;
      const isDescendant = (parentId: string | null, target: string): boolean => {
        if (!parentId) return false;
        if (parentId === target) return true;
        const parent = folders.find(f => f.id === parentId);
        if (!parent) return false;
        return isDescendant(parent.parent_folder_id, target);
      };
      if (targetFolderId && isDescendant(targetFolderId, id)) {
        setToast({ message: 'No puedes mover una carpeta dentro de sí misma', type: 'error' });
        return;
      }
      const folder = folders.find(f => f.id === id);
      if (folder?.parent_folder_id === targetFolderId) return;
      setIsMoving(true);
      const { error } = await moveFolder(supabase, id, targetFolderId);
      setIsMoving(false);
      if (error) { setToast({ message: 'Error: ' + error.message, type: 'error' }); return; }
      setToast({ message: 'Carpeta movida', type: 'success' });
      fetchData(false);
    }
  };

  const viewerResources: ViewerResource[] = files.map(f => ({
    id: f.id, name: f.name, file_url: signedUrls[f.id]?.url ?? '', file_type: f.file_type,
  }));

  return (
    <>
      <PanelNavbar title="Biblioteca de Recursos" />

      <div className="p-8 max-w-7xl mx-auto w-full relative">
        {isMoving && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#070a12]/60 backdrop-blur-md">
            <div className="bg-[#19212f] p-8 rounded-3xl border border-white/10 flex flex-col items-center gap-4 shadow-2xl">
              <Loader2 className="w-10 h-10 text-blue-500 animate-spin" />
              <p className="text-brand-cream font-medium text-lg">Moviendo...</p>
            </div>
          </div>
        )}

        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div className="flex items-center gap-4 flex-1">
            {currentFolder && (
              <button onClick={handleBack} className="p-2 bg-white/5 hover:bg-white/10 rounded-xl transition-colors">
                <ArrowLeft className="h-5 w-5 text-gray-400" />
              </button>
            )}
            <div className="relative w-full max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
              <input type="text" placeholder="Buscar archivos o carpetas..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full bg-[#19212f] border border-white/5 rounded-xl pl-11 pr-4 py-3 text-sm text-brand-cream focus:outline-none focus:border-blue-500" />
            </div>
          </div>

          {canManage && (
            <div className="flex gap-3">
              <button onClick={() => setIsFolderOpen(true)} className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-brand-cream px-4 py-2.5 rounded-xl text-sm font-medium transition-colors">
                <FolderPlus className="h-4 w-4" /> Nueva Carpeta
              </button>
              <button onClick={() => setIsUploadOpen(true)} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors shadow-lg shadow-blue-600/20">
                <Plus className="h-4 w-4" /> Subir Archivos
              </button>
            </div>
          )}
        </div>

        {/* Ruta: soltar aquí mueve a la raíz */}
        <div
          className={`mb-6 flex items-center gap-2 text-sm text-gray-400 h-8 p-1 rounded-lg transition-all relative overflow-hidden ${hoverFolder === 'root' && canManage ? 'bg-blue-500/10 ring-1 ring-blue-500' : ''}`}
          onDragEnter={(e) => { if (canManage) { e.preventDefault(); setHoverFolder('root'); } }}
          onDragLeave={(e) => { e.preventDefault(); setHoverFolder(null); }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => handleDrop(e, null)}
        >
          <span className={`cursor-pointer hover:text-white transition-colors px-2 py-1 rounded ${!currentFolder ? 'text-brand-cream font-medium bg-white/5' : ''}`} onClick={() => setCurrentFolder(null)}>
            Biblioteca
          </span>
          {currentFolder && (
            <>
              <span>/</span>
              <span className="text-brand-cream font-medium px-2 py-1">{currentFolder.name}</span>
            </>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-20"><Loader2 className="w-8 h-8 text-blue-500 animate-spin" /></div>
        ) : (
          <div className="space-y-8">
            {folders.length > 0 && (
              <div>
                <h2 className="text-sm font-medium text-gray-400 uppercase tracking-wider mb-4 select-none">Carpetas</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {folders.map(folder => (
                    <FolderCard
                      key={folder.id}
                      folder={folder}
                      canManage={canManage}
                      isHover={hoverFolder === folder.id}
                      onOpen={() => setCurrentFolder(folder)}
                      onDragStart={(e) => handleDragStart(e, 'folder', folder.id)}
                      onDragEnter={() => setHoverFolder(folder.id)}
                      onDragLeave={() => setHoverFolder(null)}
                      onDrop={(e) => handleDrop(e, folder.id)}
                      onShare={() => setShareTarget({ type: 'folder', id: folder.id, name: folder.name })}
                      onDelete={() => setDeleteTarget({ type: 'folder', id: folder.id, name: folder.name })}
                    />
                  ))}
                </div>
              </div>
            )}

            <div>
              <h2 className="text-sm font-medium text-gray-400 uppercase tracking-wider mb-4 select-none">
                Archivos {searchQuery && `(Resultados para "${searchQuery}")`}
              </h2>
              {files.length === 0 ? (
                <div className="text-center py-20 bg-[#19212f]/30 rounded-3xl border border-white/5">
                  <p className="text-gray-400 select-none">No hay archivos aquí.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                  {files.map((file, index) => (
                    <FileCard
                      key={file.id}
                      file={file}
                      previewUrl={signedUrls[file.id]?.thumb_url ?? (canManage ? signedUrls[file.id]?.url : undefined)}
                      canManage={canManage}
                      onDragStart={(e) => handleDragStart(e, 'file', file.id)}
                      onView={() => setViewerIndex(index)}
                      onShare={() => setShareTarget({ type: 'file', id: file.id, name: file.name })}
                      onDownload={() => handleDownload(file)}
                      onDelete={() => setDeleteTarget({ type: 'file', id: file.id, name: file.name })}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {isFolderOpen && (
        <FolderFormModal
          parentName={currentFolder?.name ?? null}
          isSaving={isCreatingFolder}
          onClose={() => setIsFolderOpen(false)}
          onSubmit={handleCreateFolder}
        />
      )}

      {isUploadOpen && (
        <UploadModal
          folderName={currentFolder?.name ?? null}
          uploading={uploading}
          progress={uploadProgress}
          onClose={() => setIsUploadOpen(false)}
          onUpload={handleUpload}
        />
      )}

      {deleteTarget && (
        <DeleteLibraryDialog
          target={deleteTarget}
          isDeleting={isDeleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
        />
      )}

      {shareTarget && (
        <ShareLinkModal
          targetType={shareTarget.type}
          targetId={shareTarget.id}
          targetName={shareTarget.name}
          onClose={() => setShareTarget(null)}
        />
      )}

      {viewerIndex !== null && canManage && (
        <FileViewerModal
          resources={viewerResources}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
          onDownload={(res) => {
            const f = files.find(x => x.id === res.id);
            if (f) handleDownload(f);
          }}
        />
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
