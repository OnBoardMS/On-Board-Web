// app/panel/library/page.tsx
"use client";

import { useEffect, useState, useRef, useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useSession } from "@/components/SessionProvider";
import { FileViewerModal, ViewerResource } from "@/components/FileViewerModal";
import { ShareLinkModal } from "@/components/ShareLinkModal";
import { formatDateTimeMDY } from "@/utils/formatDate";
import { 
  Plus, X, FileText, Image as ImageIcon, Trash2, Download, Folder, 
  FolderPlus, Search, ArrowLeft, User, Clock, Loader2, Lock, Share2 
} from "lucide-react";

type LibraryFile = {
  id: string; name: string; file_url: string; file_type: string | null;
  size: number; folder_id: string | null; uploaded_by: string | null;
  created_at: string; updated_at: string | null;
  uploader?: { first_name: string; last_name: string };
};

type Folder = {
  id: string; name: string; parent_folder_id: string | null;
  created_by: string | null; created_at: string; updated_at: string | null;
};

export default function LibraryPage() {
  const supabase = useMemo(() => createClient(), []);
  const { user, profile } = useSession();
  const searchParams = useSearchParams();
  const folderParam = searchParams.get('folder');

  const canManage = profile?.role === 'developer' || profile?.role === 'admin' || profile?.role === 'supervisor';

  const [files, setFiles] = useState<LibraryFile[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [currentFolder, setCurrentFolder] = useState<Folder | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const [isFolderOpen, setIsFolderOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'file' | 'folder'; id: string; name: string } | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [shareTarget, setShareTarget] = useState<{ type: 'file' | 'folder'; id: string; name: string } | null>(null);

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [filesToUpload, setFilesToUpload] = useState<Array<{ file: File; name: string }>>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [folderName, setFolderName] = useState("");

  const [dragging, setDragging] = useState<{ type: 'file' | 'folder'; id: string } | null>(null);
  const [hoverFolder, setHoverFolder] = useState<string | null>(null);
  const [isMoving, setIsMoving] = useState(false);

  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    if (!folderParam) return;
    supabase.from('folders').select('*').eq('id', folderParam).single().then(({ data }) => {
      if (data) setCurrentFolder(data as Folder);
    });
  }, [folderParam, supabase]);

  const fetchData = useCallback(async (showLoading = true) => {
    if (showLoading) setLoading(true);

    let folderQuery = supabase.from('folders').select('*').order('name');
    if (currentFolder) folderQuery = folderQuery.eq('parent_folder_id', currentFolder.id);
    else folderQuery = folderQuery.is('parent_folder_id', null);
    if (searchQuery) folderQuery = folderQuery.ilike('name', `%${searchQuery}%`);

    let fileQuery = supabase.from('library_files').select('*, uploader:profiles(first_name, last_name)').order('created_at', { ascending: false });
    if (currentFolder) fileQuery = fileQuery.eq('folder_id', currentFolder.id);
    else fileQuery = fileQuery.is('folder_id', null);
    if (searchQuery) fileQuery = fileQuery.ilike('name', `%${searchQuery}%`);

    const [{ data: foldersData }, { data: filesData }] = await Promise.all([folderQuery, fileQuery]);
    if (foldersData) setFolders(foldersData as Folder[]);
    if (filesData) setFiles(filesData as any[]);
    setLoading(false);
  }, [supabase, currentFolder, searchQuery]);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    const channel = supabase
      .channel(`library-rt-${Math.random().toString(36).substring(7)}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'library_files' }, () => fetchData(false))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'folders' }, () => fetchData(false))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [supabase, fetchData]);

  const handleBack = async () => {
    if (!currentFolder) return;
    if (currentFolder.parent_folder_id) {
      const { data } = await supabase.from('folders').select('*').eq('id', currentFolder.parent_folder_id).single();
      if (data) setCurrentFolder(data as Folder);
    } else {
      setCurrentFolder(null);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const newFiles = Array.from(e.target.files).map(file => ({ file, name: file.name.split('.')[0] }));
      setFilesToUpload(prev => [...prev, ...newFiles]);
    }
  };

  const removeFileFromQueue = (index: number) => {
    setFilesToUpload(prev => prev.filter((_, i) => i !== index));
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (filesToUpload.length === 0) return;
    setUploading(true);
    setUploadProgress(10);
    let successCount = 0;
    const totalFiles = filesToUpload.length;

    try {
      for (let i = 0; i < totalFiles; i++) {
        const item = filesToUpload[i];
        const file = item.file;
        const fileExt = file.name.split('.').pop();
        const filePath = `${Math.random()}.${fileExt}`;
        const { error: uploadError } = await supabase.storage.from('library').upload(filePath, file, { upsert: true });
        if (uploadError) throw uploadError;
        const { data: urlData } = supabase.storage.from('library').getPublicUrl(filePath);
        const { error: dbError } = await supabase.from('library_files').insert({
          name: item.name, file_url: urlData.publicUrl, file_type: file.type, size: file.size,
          uploaded_by: user?.id, folder_id: currentFolder ? currentFolder.id : null,
          updated_at: new Date().toISOString()
        });
        if (dbError) throw dbError;
        successCount++;
        setUploadProgress(Math.round((successCount / totalFiles) * 100));
      }
      setTimeout(() => {
        setToast({ message: `${successCount} archivo(s) subido(s)`, type: 'success' });
        setIsUploadOpen(false);
        setFilesToUpload([]);
        setUploadProgress(0);
        fetchData(false);
      }, 500);
    } catch (error: any) {
      setToast({ message: 'Error: ' + error.message, type: 'error' });
    } finally {
      setUploading(false);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    const { error } = await supabase.from('folders').insert({
      name: folderName, created_by: user?.id,
      parent_folder_id: currentFolder ? currentFolder.id : null,
    });
    if (!error) {
      setToast({ message: 'Carpeta creada', type: 'success' });
      setIsFolderOpen(false);
      setFolderName("");
      fetchData(false);
    } else setToast({ message: error.message, type: 'error' });
    setUploading(false);
  };

  const handleDownload = async (file: LibraryFile) => {
    if (!user) return;
    if (canManage) {
      const link = document.createElement('a');
      link.href = file.file_url; link.download = file.name; link.target = '_blank';
      link.click();
      return;
    }

    setToast({
      message: 'Tu descarga está siendo verificada por los administradores. Espera la respuesta, será enviada a notificaciones.',
      type: 'success'
    });

    (async () => {
      try {
        const { data: approvedRequest } = await supabase
          .from('download_requests').select('*')
          .eq('file_id', file.id).eq('user_id', user.id)
          .eq('status', 'approved').is('used_at', null)
          .limit(1).maybeSingle();

        if (approvedRequest) {
          await supabase.from('download_requests').update({
            status: 'used', used_at: new Date().toISOString(),
          }).eq('id', approvedRequest.id);
          const link = document.createElement('a');
          link.href = file.file_url; link.download = file.name; link.target = '_blank';
          link.click();
          setToast({ message: 'Descarga iniciada', type: 'success' });
          return;
        }

        const { data: pending } = await supabase
          .from('download_requests').select('*')
          .eq('file_id', file.id).eq('user_id', user.id)
          .eq('status', 'pending').limit(1).maybeSingle();

        if (pending) {
          setToast({ message: 'Ya tienes una solicitud pendiente para este archivo', type: 'error' });
          return;
        }

        const { error: insertError } = await supabase.from('download_requests').insert([{
          file_id: file.id, user_id: user.id, status: 'pending',
        }]);

        if (insertError) {
          setToast({ message: 'Error al crear solicitud: ' + insertError.message, type: 'error' });
          return;
        }

        const { data: admins } = await supabase
          .from('profiles').select('id')
          .in('role', ['developer', 'admin', 'supervisor']);

        if (admins && admins.length > 0) {
          await supabase.from('notifications').insert(
            admins.map(a => ({
              user_id: a.id, title: 'Solicitud de descarga',
              message: `${profile?.first_name || 'Un usuario'} solicita descargar "${file.name}"`,
              link: '/panel/permissions',
            }))
          );
        }
      } catch (err) {
        console.error('Error en flujo de descarga:', err);
      }
    })();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.type === 'file') {
        const file = files.find(f => f.id === deleteTarget.id);
        if (file) {
          const fileName = file.file_url.split('/').pop();
          if (fileName) await supabase.storage.from('library').remove([fileName]);
        }
        await supabase.from('library_files').delete().eq('id', deleteTarget.id);
      } else {
        const getAllFiles = async (fId: string): Promise<LibraryFile[]> => {
          const { data: fs } = await supabase.from('library_files').select('*').eq('folder_id', fId);
          const { data: sub } = await supabase.from('folders').select('*').eq('parent_folder_id', fId);
          let all = (fs || []) as LibraryFile[];
          for (const s of (sub || [])) all = all.concat(await getAllFiles((s as any).id));
          return all;
        };
        const allFiles = await getAllFiles(deleteTarget.id);
        const paths = allFiles.map(f => f.file_url.split('/').pop()).filter(Boolean) as string[];
        if (paths.length > 0) await supabase.storage.from('library').remove(paths);
        await supabase.from('folders').delete().eq('id', deleteTarget.id);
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
    setDragging({ type, id });
  };

  const handleDrop = async (e: React.DragEvent, targetFolderId: string | null) => {
    e.preventDefault(); e.stopPropagation();
    if (!canManage) return;
    const type = e.dataTransfer.getData('type');
    const id = e.dataTransfer.getData('id');
    setHoverFolder(null);
    setDragging(null);

    if (type === 'file' && id) {
      if (!currentFolder && !targetFolderId) return;
      if (currentFolder?.id === targetFolderId) return;
      setIsMoving(true);
      await supabase.from('library_files').update({ folder_id: targetFolderId }).eq('id', id);
      setIsMoving(false);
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
      await supabase.from('folders').update({ parent_folder_id: targetFolderId }).eq('id', id);
      setIsMoving(false);
      setToast({ message: 'Carpeta movida', type: 'success' });
      fetchData(false);
    }
  };

  const viewerResources: ViewerResource[] = files.map(f => ({
    id: f.id, name: f.name, file_url: f.file_url, file_type: f.file_type,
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
                    <div
                      key={folder.id}
                      onClick={() => setCurrentFolder(folder)}
                      draggable={canManage}
                      onDragStart={(e) => handleDragStart(e, 'folder', folder.id)}
                      onDragEnter={(e) => { if (canManage) { e.preventDefault(); setHoverFolder(folder.id); } }}
                      onDragLeave={(e) => { if (e.currentTarget.contains(e.relatedTarget as Node)) return; setHoverFolder(null); }}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={(e) => handleDrop(e, folder.id)}
                      className={`relative overflow-hidden bg-[#19212f] rounded-2xl p-5 border cursor-pointer flex items-center gap-4 transition-all group ${hoverFolder === folder.id && canManage ? 'border-blue-500 scale-[1.02] shadow-lg shadow-blue-500/20' : 'border-white/5 hover:border-blue-500/50'}`}
                    >
                      {/* ✨ EFECTO DE LLENADO: degradado que sube cuando arrastras un archivo */}
                      {hoverFolder === folder.id && canManage && (
                        <div className="absolute inset-0 pointer-events-none overflow-hidden rounded-2xl">
                          <div className="absolute inset-x-0 bottom-0 w-full bg-gradient-to-t from-blue-500/50 via-blue-500/20 to-transparent animate-fill-up" />
                        </div>
                      )}

                      <div className="relative z-10 flex items-center gap-4 w-full">
                        <Folder className={`h-10 w-10 shrink-0 transition-colors ${hoverFolder === folder.id && canManage ? 'text-blue-400 fill-blue-400/40' : 'text-blue-400 fill-blue-400/20'}`} />
                        <div className="overflow-hidden flex-1">
                          <h3 className="text-brand-cream font-medium line-clamp-1">{folder.name}</h3>
                          <p className="text-xs text-gray-500 mt-1 flex items-center gap-1 select-none">
                            <Clock className="h-3 w-3" /> {formatDateTimeMDY(folder.updated_at || folder.created_at)}
                          </p>
                        </div>
                        {canManage && (
                          <div className="flex gap-1 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity relative z-20">
                            <button
                              onClick={(e) => { e.stopPropagation(); setShareTarget({ type: 'folder', id: folder.id, name: folder.name }); }}
                              className="p-1.5 text-gray-500 hover:text-blue-400"
                              title="Compartir"
                            >
                              <Share2 className="h-4 w-4" />
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); setDeleteTarget({ type: 'folder', id: folder.id, name: folder.name }); }}
                              className="p-1.5 text-gray-500 hover:text-red-400"
                              title="Eliminar"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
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
                  {files.map(file => {
                    const isImage = file.file_type?.includes('image');
                    return (
                      <div
                        key={file.id}
                        draggable={canManage}
                        onDragStart={(e) => handleDragStart(e, 'file', file.id)}
                        className="bg-[#19212f] rounded-2xl border border-white/5 shadow-lg overflow-hidden flex flex-col group hover:border-blue-500/50 transition-all cursor-pointer"
                      >
                        <div className="relative aspect-video bg-[#0f1520] flex items-center justify-center overflow-hidden" onClick={() => canManage && setViewerIndex(files.findIndex(f => f.id === file.id))}>
                          {isImage ? (
                            <img src={file.file_url} alt={file.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 pointer-events-none" />
                          ) : (
                            <FileText className="h-12 w-12 text-gray-600 pointer-events-none" />
                          )}
                          {!canManage && (
                            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                              <Lock className="h-8 w-8 text-white/80" />
                            </div>
                          )}
                          <div className="absolute top-2 right-2 flex gap-1.5 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity">
                            {canManage && (
                              <button
                                onClick={(e) => { e.stopPropagation(); setShareTarget({ type: 'file', id: file.id, name: file.name }); }}
                                className="p-2 bg-blue-600/90 hover:bg-blue-600 text-white rounded-lg backdrop-blur-sm"
                                title="Compartir"
                              >
                                <Share2 className="h-4 w-4" />
                              </button>
                            )}
                            <button
                              onClick={(e) => { e.stopPropagation(); handleDownload(file); }}
                              className="p-2 bg-blue-600/90 hover:bg-blue-600 text-white rounded-lg backdrop-blur-sm"
                              title="Descargar"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                            {canManage && (
                              <button
                                onClick={(e) => { e.stopPropagation(); setDeleteTarget({ type: 'file', id: file.id, name: file.name }); }}
                                className="p-2 bg-red-500/80 hover:bg-red-500 text-white rounded-lg backdrop-blur-sm"
                                title="Eliminar"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="p-4 flex flex-col flex-grow">
                          <h3 className="text-brand-cream font-medium text-sm line-clamp-1 mb-1">{file.name}</h3>
                          <p className="text-[0.65rem] text-gray-500 mb-2 flex items-center gap-1 select-none">
                            <Clock className="h-3 w-3" /> {formatDateTimeMDY(file.updated_at || file.created_at)}
                          </p>
                          <div className="flex items-center gap-1.5 text-[0.7rem] text-blue-400/80 mb-2 bg-blue-500/5 w-fit px-2 py-1 rounded-md select-none">
                            <User className="h-3 w-3" />
                            {file.uploader ? `${file.uploader.first_name} ${file.uploader.last_name}` : 'Sistema'}
                          </div>
                          <div className="mt-auto flex items-center justify-between text-xs text-gray-500 select-none">
                            <span className="capitalize flex items-center">
                              {isImage ? <ImageIcon className="h-3 w-3 mr-1" /> : <FileText className="h-3 w-3 mr-1" />}
                              {file.file_type?.split('/')[1] || 'Archivo'}
                            </span>
                            <span>{(file.size / 1024 / 1024).toFixed(1)} MB</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {isFolderOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#19212f] w-full max-w-sm rounded-3xl border border-white/10 shadow-2xl p-8 relative">
            <button onClick={() => setIsFolderOpen(false)} className="absolute top-6 right-6 text-gray-400 hover:text-white"><X className="h-5 w-5" /></button>
            <h2 className="text-2xl font-display font-semibold text-brand-cream mb-6">Nueva Carpeta</h2>
            <form onSubmit={handleCreateFolder} className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1">Nombre de la carpeta</label>
                <input required type="text" value={folderName} onChange={e => setFolderName(e.target.value)} placeholder="Ej: Manuales de Marca" className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
                {currentFolder && <p className="text-xs text-gray-500 mt-1">Se creará dentro de &quot;{currentFolder.name}&quot;</p>}
              </div>
              <button disabled={uploading} type="submit" className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-4 rounded-xl transition-colors disabled:opacity-50">
                {uploading ? "Creando..." : "Crear Carpeta"}
              </button>
            </form>
          </div>
        </div>
      )}

      {isUploadOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#19212f] w-full max-w-lg rounded-3xl border border-white/10 shadow-2xl p-8 relative max-h-[90vh] overflow-y-auto">
            <button disabled={uploading} onClick={() => setIsUploadOpen(false)} className="absolute top-6 right-6 text-gray-400 hover:text-white disabled:opacity-50"><X className="h-5 w-5" /></button>
            <h2 className="text-2xl font-display font-semibold text-brand-cream mb-6">Subir a {currentFolder ? currentFolder.name : "Biblioteca"}</h2>
            <form onSubmit={handleUpload} className="space-y-4">
              <div onClick={() => !uploading && fileInputRef.current?.click()} className={`border-2 border-dashed border-white/20 rounded-2xl p-8 text-center transition-colors bg-[#070a12] ${uploading ? 'opacity-50 cursor-not-allowed' : 'hover:border-blue-500 cursor-pointer'}`}>
                <div className="text-gray-400 select-none">
                  <Plus className="h-8 w-8 mx-auto mb-2" />
                  <p className="text-sm">Haz clic para seleccionar uno o varios archivos</p>
                </div>
              </div>
              <input type="file" multiple ref={fileInputRef} onChange={handleFileSelect} className="hidden" disabled={uploading} />
              {filesToUpload.length > 0 && !uploading && (
                <div className="space-y-3 mt-6">
                  <p className="text-sm text-gray-400 font-medium select-none">Archivos en cola ({filesToUpload.length})</p>
                  <div className="max-h-[200px] overflow-y-auto pr-2 space-y-2">
                    {filesToUpload.map((item, index) => (
                      <div key={index} className="flex items-center gap-3 bg-[#070a12] p-3 rounded-xl border border-white/5">
                        <FileText className="h-5 w-5 text-blue-400 shrink-0" />
                        <input type="text" value={item.name} onChange={(e) => { const q = [...filesToUpload]; q[index].name = e.target.value; setFilesToUpload(q); }} className="flex-1 bg-transparent border-none text-sm text-brand-cream focus:outline-none" />
                        <button type="button" onClick={() => removeFileFromQueue(index)} className="text-gray-500 hover:text-red-400"><X className="h-4 w-4" /></button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {uploading && (
                <div className="mt-6 space-y-2">
                  <div className="flex justify-between text-xs text-gray-400 select-none"><span>Subiendo...</span><span>{uploadProgress}%</span></div>
                  <div className="w-full bg-[#070a12] rounded-full h-2.5 overflow-hidden border border-white/5">
                    <div className="bg-blue-500 h-2.5 rounded-full transition-all" style={{ width: `${uploadProgress}%` }}></div>
                  </div>
                </div>
              )}
              <button disabled={filesToUpload.length === 0 || uploading} type="submit" className="w-full mt-6 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-4 rounded-xl transition-colors disabled:opacity-50">
                {uploading ? "Subiendo archivos..." : "Subir todo a la Biblioteca"}
              </button>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#19212f] w-full max-w-sm rounded-3xl border border-white/10 shadow-2xl p-8 text-center">
            <Trash2 className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-brand-cream mb-2">¿Eliminar {deleteTarget.type === 'folder' ? 'carpeta' : 'archivo'}?</h3>
            <p className="text-sm text-gray-400 mb-6">
              {deleteTarget.type === 'folder' ? `Se borrará "${deleteTarget.name}" y todo su contenido.` : `Se borrará "${deleteTarget.name}".`}
            </p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-brand-cream font-medium rounded-xl">Cancelar</button>
              <button onClick={confirmDelete} disabled={isDeleting} className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white font-medium rounded-xl disabled:opacity-50">{isDeleting ? "Eliminando..." : "Sí, eliminar"}</button>
            </div>
          </div>
        </div>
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