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
import { useTouchFolderDrop, type TouchDragItem } from "@/hooks/useTouchFolderDrop";
import {
  canManageLibrary, getFolder, listLibrary, uploadLibraryFile, createFolder,
  deleteLibraryFile, deleteFolderTree, moveFile, moveFolder, triggerDownload, requestDownload,
  fetchSignedUrls, fetchDownloadUrl, backfillThumbnail, type SignedFileUrls,
  type LibraryFile, type LibraryFolder, type LibraryTarget,
} from "@/utils/library";
import { usePanelT } from "@/hooks/usePanelT";
import { Plus, FolderPlus, Search, ArrowLeft, Loader2, Folder, FileText } from "lucide-react";

// Caché de URLs firmadas en la sesión del navegador (ver el efecto de firmas en la página)
const SIGNED_CACHE_KEY = "library-signed-urls";
const SIGNED_MAX_AGE_MS = 50 * 60 * 1000; // caducan a la hora
type SignedCache = { at: number; manager: boolean; urls: Record<string, SignedFileUrls> };
function readSignedCache(manager: boolean): SignedCache | null {
  try {
    const cached = JSON.parse(sessionStorage.getItem(SIGNED_CACHE_KEY) || "null") as SignedCache | null;
    if (cached && cached.manager === manager && Date.now() - cached.at < SIGNED_MAX_AGE_MS) return cached;
  } catch {}
  return null;
}
function writeSignedCache(cache: SignedCache) {
  try { sessionStorage.setItem(SIGNED_CACHE_KEY, JSON.stringify(cache)); } catch {}
}

export default function LibraryPage() {
  const supabase = useMemo(() => createClient(), []);
  const { user, profile } = useSession();
  const { t } = usePanelT();
  const L = t.library;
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
  // Las firmas se guardan en la sesión del navegador hasta los 50 min: al volver a la biblioteca se usan las
  // mismas URLs y las miniaturas salen al instante de la caché (antes se firmaban de nuevo en cada visita,
  // con URLs distintas, y se volvía a esperar al servidor y a descargar todo).
  const signedAtRef = useRef(0);
  const signedAsManagerRef = useRef<boolean | null>(null);
  const requestedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!profile || files.length === 0) return;
    if (signedAtRef.current === 0) {
      const cached = readSignedCache(canManage);
      if (cached) {
        signedAtRef.current = cached.at;
        signedAsManagerRef.current = canManage;
        requestedRef.current = new Set(Object.keys(cached.urls));
        setSignedUrls(cached.urls);
      }
    }
    const stale = Date.now() - signedAtRef.current > SIGNED_MAX_AGE_MS || signedAsManagerRef.current !== canManage;
    if (stale) requestedRef.current = new Set();
    const ids = files.map(f => f.id).filter(id => !requestedRef.current.has(id));
    if (ids.length === 0) return;
    ids.forEach(id => requestedRef.current.add(id));
    if (stale) { signedAtRef.current = Date.now(); signedAsManagerRef.current = canManage; }
    // Sin cancelar: los ids ya quedaron marcados como pedidos, la respuesta siempre se guarda
    const signedAt = signedAtRef.current;
    fetchSignedUrls(ids).then(urls => {
      const base = stale ? {} : (readSignedCache(canManage)?.urls ?? {});
      writeSignedCache({ at: signedAt, manager: canManage, urls: { ...base, ...urls } });
      setSignedUrls(prev => (stale ? urls : { ...prev, ...urls }));
    });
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
        setToast({ message: L.uploadedCount(successCount), type: 'success' });
        setIsUploadOpen(false);
        setUploadProgress(0);
        fetchData(false);
      }, 500);
    } catch (error: any) {
      setToast({ message: t.common.errorPrefix + error.message, type: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const handleCreateFolder = async (name: string) => {
    setIsCreatingFolder(true);
    const { error } = await createFolder(supabase, name, currentFolder?.id ?? null, user?.id);
    if (!error) {
      setToast({ message: L.folderCreated, type: 'success' });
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
      else setToast({ message: t.common.errorPrefix + ('error' in result ? result.error : L.downloadFailed), type: 'error' });
      return;
    }

    setToast({
      message: L.downloadVerifying,
      type: 'success'
    });

    // El servidor comprueba si hay una solicitud aprobada (y la marca como usada)
    const result = await fetchDownloadUrl(file.id);
    if ('url' in result) {
      triggerDownload(result.url);
      setToast({ message: L.downloadStarted, type: 'success' });
      return;
    }
    if ('error' in result) {
      setToast({ message: t.common.errorPrefix + result.error, type: 'error' });
      return;
    }

    requestDownload(supabase, file, user.id, profile?.first_name || 'Un usuario')
      .then(result => {
        if (result === 'pending') {
          setToast({ message: L.requestPending, type: 'error' });
        } else if (typeof result === 'object') {
          setToast({ message: L.requestError + result.error, type: 'error' });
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
      setToast({ message: L.deleted, type: 'success' });
      fetchData(false);
    } catch (error: any) {
      setToast({ message: t.common.errorPrefix + error.message, type: 'error' });
    } finally {
      setIsDeleting(false);
      setDeleteTarget(null);
    }
  };

  const handleDragStart = (e: React.DragEvent, type: 'file' | 'folder', id: string) => {
    // Sin permiso, o si ya se está arrastrando con el dedo, se cancela el arrastre nativo
    if (!canManage || touchDrag.isTouchDragging()) { e.preventDefault(); return; }
    e.dataTransfer.setData('type', type);
    e.dataTransfer.setData('id', id);
  };

  const handleDrop = async (e: React.DragEvent, targetFolderId: string | null) => {
    e.preventDefault(); e.stopPropagation();
    if (!canManage) return;
    const type = e.dataTransfer.getData('type');
    const id = e.dataTransfer.getData('id');
    setHoverFolder(null);
    await moveItem(type, id, targetFolderId);
  };

  /** Mueve un archivo o una carpeta a otra carpeta (null = raíz). Lo usan el arrastre con mouse y con el dedo. */
  const moveItem = async (type: string, id: string, targetFolderId: string | null) => {
    if (!canManage) return;
    if (type === 'file' && id) {
      if (!currentFolder && !targetFolderId) return;
      if (currentFolder?.id === targetFolderId) return;
      setIsMoving(true);
      const { error } = await moveFile(supabase, id, targetFolderId);
      setIsMoving(false);
      if (error) { setToast({ message: t.common.errorPrefix + error.message, type: 'error' }); return; }
      setToast({ message: L.fileMoved, type: 'success' });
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
        setToast({ message: L.folderIntoItself, type: 'error' });
        return;
      }
      const folder = folders.find(f => f.id === id);
      if (folder?.parent_folder_id === targetFolderId) return;
      setIsMoving(true);
      const { error } = await moveFolder(supabase, id, targetFolderId);
      setIsMoving(false);
      if (error) { setToast({ message: t.common.errorPrefix + error.message, type: 'error' }); return; }
      setToast({ message: L.folderMoved, type: 'success' });
      fetchData(false);
    }
  };

  // Arrastre con el dedo (celular): mantener presionado y soltar sobre una carpeta o sobre la ruta
  const touchDrag = useTouchFolderDrop(canManage, (item: TouchDragItem, targetFolderId) => {
    moveItem(item.type, item.id, targetFolderId);
  });
  const dropHover = touchDrag.hoverTarget ?? hoverFolder;

  const viewerResources: ViewerResource[] = files.map(f => ({
    id: f.id, name: f.name, file_url: signedUrls[f.id]?.url ?? '', file_type: f.file_type,
  }));

  return (
    <>
      <PanelNavbar title="Biblioteca de Recursos" />

      {/* Lo que se arrastra con el dedo: va un poco arriba del dedo para que se vea */}
      {touchDrag.active && (
        <div
          className="fixed z-[60] pointer-events-none -translate-x-1/2 -translate-y-[140%] flex items-center gap-2 max-w-[70vw] rounded-xl bg-panel-raised px-3 py-2 text-sm font-semibold text-brand-cream shadow-pop ring-1 ring-blue-400/60"
          style={{ left: touchDrag.active.x, top: touchDrag.active.y }}
        >
          {touchDrag.active.type === 'folder'
            ? <Folder className="h-4 w-4 shrink-0 text-blue-400 fill-blue-400/25" />
            : <FileText className="h-4 w-4 shrink-0 text-blue-400" />}
          <span className="truncate">{touchDrag.active.name}</span>
        </div>
      )}

      <div className="px-4 pt-8 pb-24 md:px-10 md:py-10 max-w-[1280px] mx-auto w-full relative">
        {isMoving && (
          <div className="panel-overlay z-[100]">
            <div className="panel-modal px-10 py-8 flex flex-col items-center gap-3">
              <Loader2 className="w-7 h-7 text-blue-400 animate-spin" />
              <p className="text-brand-cream font-semibold">{L.moving}</p>
            </div>
          </div>
        )}

        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 md:gap-4 mb-6">
          <div className="flex items-center gap-3 flex-1">
            {currentFolder && (
              <button onClick={handleBack} aria-label={L.backFolder} className="panel-btn-secondary h-[46px] w-[46px] p-0 shrink-0">
                <ArrowLeft className="h-5 w-5" />
              </button>
            )}
            <div className="relative w-full md:max-w-md">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
              <input type="text" placeholder={L.search} value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="panel-input pl-11 bg-panel-surface" />
            </div>
          </div>

          {canManage && (
            <div className="flex gap-3">
              <button onClick={() => setIsFolderOpen(true)} className="panel-btn-secondary flex-1 md:flex-none">
                <FolderPlus className="h-4 w-4" /> {L.newFolder}
              </button>
              <button onClick={() => setIsUploadOpen(true)} className="panel-btn-primary flex-1 md:flex-none">
                <Plus className="h-4 w-4" /> {L.uploadFiles}
              </button>
            </div>
          )}
        </div>

        {/* Ruta: soltar aquí mueve a la raíz */}
        <div
          data-drop-folder="root"
          className={`mb-8 flex items-center gap-1 text-sm text-panel-muted h-9 p-1 rounded-xl transition-all relative overflow-hidden ${dropHover === 'root' && canManage ? 'bg-blue-500/10 ring-1 ring-blue-400' : ''}`}
          onDragEnter={(e) => { if (canManage) { e.preventDefault(); setHoverFolder('root'); } }}
          onDragLeave={(e) => { e.preventDefault(); setHoverFolder(null); }}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => handleDrop(e, null)}
        >
          <span className={`cursor-pointer hover:text-brand-cream transition-colors px-2.5 py-1 rounded-lg ${!currentFolder ? 'text-brand-cream font-semibold bg-white/[0.06]' : ''}`} onClick={() => setCurrentFolder(null)}>
            {L.root}
          </span>
          {currentFolder && (
            <>
              <span className="text-panel-dim">/</span>
              <span className="text-brand-cream font-semibold px-2.5 py-1 rounded-lg bg-white/[0.06]">{currentFolder.name}</span>
            </>
          )}
        </div>

        {loading ? (
          <div className="flex justify-center items-center py-20"><Loader2 className="w-6 h-6 text-blue-400 animate-spin" /></div>
        ) : (
          <div className="space-y-8">
            {folders.length > 0 && (
              <div>
                <h2 className="font-display text-[17px] font-bold tracking-[-0.01em] text-brand-cream mb-4 select-none">{L.folders}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4">
                  {folders.map(folder => (
                    <FolderCard
                      key={folder.id}
                      folder={folder}
                      canManage={canManage}
                      isHover={dropHover === folder.id}
                      isDragging={touchDrag.active?.id === folder.id}
                      onTouchStart={touchDrag.start({ type: 'folder', id: folder.id, name: folder.name })}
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
              <h2 className="font-display text-[17px] font-bold tracking-[-0.01em] text-brand-cream mb-4 select-none">
                {L.files} {searchQuery && <span className="font-sans text-sm font-normal text-panel-muted">{L.resultsFor(searchQuery)}</span>}
              </h2>
              {files.length === 0 ? (
                <div className="text-center py-16 rounded-2xl border border-dashed border-panel-line2">
                  <p className="text-sm text-panel-dim select-none">{L.noFiles}</p>
                </div>
              ) : (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-5">
                  {files.map((file, index) => (
                    <FileCard
                      key={file.id}
                      file={file}
                      previewUrl={signedUrls[file.id]?.thumb_url ?? (canManage ? signedUrls[file.id]?.url : undefined)}
                      canManage={canManage}
                      onDragStart={(e) => handleDragStart(e, 'file', file.id)}
                      isDragging={touchDrag.active?.id === file.id}
                      onTouchStart={touchDrag.start({ type: 'file', id: file.id, name: file.name })}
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
