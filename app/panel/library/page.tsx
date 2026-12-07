"use client";

import { useEffect, useState, useRef } from "react";
import Sidebar from "@/components/Sidebar";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { Plus, X, FileText, Image as ImageIcon, Trash2, Download, Folder, FolderPlus, Search, ArrowLeft, User, Clock } from "lucide-react";

export default function LibraryPage() {
  const [files, setFiles] = useState<any[]>([]);
  const [folders, setFolders] = useState<any[]>([]);
  const [currentFolder, setCurrentFolder] = useState<any>(null); 
  const [searchQuery, setSearchQuery] = useState("");
  
  const [isFileModalOpen, setIsFileModalOpen] = useState(false);
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0); // Nuevo estado para la barra
  
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [filesToUpload, setFilesToUpload] = useState<any[]>([]);
  const [folderName, setFolderName] = useState("");

  const [toast, setToast] = useState<{ message: string, type: "success" | "error" } | null>(null);

  useEffect(() => {
    fetchData();
  }, [currentFolder, searchQuery]);

  const fetchData = async () => {
    setLoading(true);
    if (!currentFolder) {
      let folderQuery = supabase.from("folders").select("*").order("name");
      if (searchQuery) folderQuery = folderQuery.ilike("name", `%${searchQuery}%`);
      const { data: foldersData } = await folderQuery;
      if (foldersData) setFolders(foldersData);
    }

    let fileQuery = supabase
      .from("library_files")
      .select(`*, uploader:profiles(first_name, last_name)`)
      .order("created_at", { ascending: false });

    if (currentFolder) {
      fileQuery = fileQuery.eq("folder_id", currentFolder.id);
    } else {
      fileQuery = fileQuery.is("folder_id", null);
    }

    if (searchQuery) {
      fileQuery = fileQuery.ilike("name", `%${searchQuery}%`);
    }

    const { data: filesData } = await fileQuery;
    if (filesData) setFiles(filesData);
    setLoading(false);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const selectedFiles = Array.from(e.target.files).map(file => ({
        file,
        name: file.name.split('.')[0]
      }));
      setFilesToUpload(prev => [...prev, ...selectedFiles]);
    }
  };

  const removeFileFromQueue = (index: number) => {
    setFilesToUpload(prev => prev.filter((_, i) => i !== index));
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploading(true);
    const { data: { user } } = await supabase.auth.getUser();
    
    const { error } = await supabase.from("folders").insert({
      name: folderName,
      created_by: user?.id
    });

    if (!error) {
      setToast({ message: "Carpeta creada", type: "success" });
      setIsFolderModalOpen(false);
      setFolderName("");
      fetchData();
    } else {
      setToast({ message: error.message, type: "error" });
    }
    setUploading(false);
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (filesToUpload.length === 0) return;
    setUploading(true);
    setUploadProgress(10); // Iniciar barra

    const { data: { user } } = await supabase.auth.getUser();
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
          name: item.name,
          file_url: urlData.publicUrl,
          file_type: file.type,
          size: file.size,
          uploaded_by: user?.id,
          folder_id: currentFolder ? currentFolder.id : null,
          updated_at: new Date().toISOString() // Fecha de modificación
        });

        if (dbError) throw dbError;
        
        successCount++;
        // Actualizar la barra de progreso (ej: si son 4 archivos, sube 25% por cada uno)
        setUploadProgress(Math.round((successCount / totalFiles) * 100));
      }

      // Esperar un momento para que el usuario vea la barra al 100%
      setTimeout(() => {
        setToast({ message: `${successCount} archivo(s) subido(s)`, type: "success" });
        setIsFileModalOpen(false);
        setFilesToUpload([]);
        setUploadProgress(0);
        fetchData(); // Recién aquí se refresca la tabla
      }, 500);

    } catch (error: any) {
      setToast({ message: "Error: " + error.message, type: "error" });
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string, fileUrl: string) => {
    if (!confirm("¿Estás seguro de que deseas eliminar este archivo?")) return;
    try {
      const fileName = fileUrl.split('/').pop();
      if (fileName) await supabase.storage.from('library').remove([fileName]);
      const { error } = await supabase.from('library_files').delete().eq('id', id);
      if (error) throw error;
      setToast({ message: "Archivo eliminado", type: "success" });
      fetchData();
    } catch (error: any) {
      setToast({ message: error.message, type: "error" });
    }
  };

  // Formateador de fecha tipo Windows
  const formatDate = (dateString: string) => {
    if (!dateString) return "";
    const date = new Date(dateString);
    return date.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' }) + 
           ' ' + date.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <div className="flex h-screen bg-[#070a12] overflow-hidden">
      <div className="hidden md:block"><Sidebar /></div>

      <main className="flex-1 flex flex-col h-full overflow-y-auto">
        <PanelNavbar title="Biblioteca de Recursos" />

        <div className="p-8 max-w-7xl mx-auto w-full">
          
          {/* BARRA DE HERRAMIENTAS */}
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
            <div className="flex items-center gap-4 flex-1">
              {currentFolder && (
                <button onClick={() => setCurrentFolder(null)} className="p-2 bg-white/5 hover:bg-white/10 rounded-xl transition-colors">
                  <ArrowLeft className="h-5 w-5 text-gray-400" />
                </button>
              )}
              <div className="relative w-full max-w-md">
                <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                <input 
                  type="text" 
                  placeholder="Buscar archivos o carpetas..." 
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-[#19212f] border border-white/5 rounded-xl pl-11 pr-4 py-3 text-sm text-brand-cream focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex gap-3">
              <button onClick={() => setIsFolderModalOpen(true)} className="flex items-center gap-2 bg-white/5 hover:bg-white/10 text-brand-cream px-4 py-2.5 rounded-xl text-sm font-medium transition-colors">
                <FolderPlus className="h-4 w-4" /> Nueva Carpeta
              </button>
              <button onClick={() => setIsFileModalOpen(true)} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors shadow-lg shadow-blue-600/20">
                <Plus className="h-4 w-4" /> Subir Archivos
              </button>
            </div>
          </div>

          {/* BREADCRUMBS */}
          <div className="mb-6 flex items-center gap-2 text-sm text-gray-400">
            <span className="cursor-pointer hover:text-white transition-colors" onClick={() => setCurrentFolder(null)}>Biblioteca</span>
            {currentFolder && (
              <>
                <span>/</span>
                <span className="text-brand-cream font-medium">{currentFolder.name}</span>
              </>
            )}
          </div>

          {/* VISTA DE CONTENIDO */}
          {loading ? (
            <p className="text-gray-400">Cargando...</p>
          ) : (
            <div className="space-y-8">
              
              {/* CARPETAS */}
              {!currentFolder && folders.length > 0 && (
                <div>
                  <h2 className="text-sm font-medium text-gray-400 uppercase tracking-wider mb-4">Carpetas</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {folders.map(folder => (
                      <div 
                        key={folder.id} 
                        onClick={() => setCurrentFolder(folder)}
                        className="bg-[#19212f] rounded-2xl p-5 border border-white/5 hover:border-blue-500/30 cursor-pointer flex items-center gap-4 transition-all group"
                      >
                        <Folder className="h-10 w-10 text-blue-400 fill-blue-400/20 shrink-0" />
                        <div className="overflow-hidden">
                          <h3 className="text-brand-cream font-medium line-clamp-1">{folder.name}</h3>
                          <p className="text-xs text-gray-500 mt-1 flex items-center gap-1"><Clock className="h-3 w-3"/> {formatDate(folder.updated_at || folder.created_at)}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ARCHIVOS */}
              <div>
                <h2 className="text-sm font-medium text-gray-400 uppercase tracking-wider mb-4">
                  Archivos {searchQuery && `(Resultados para "${searchQuery}")`}
                </h2>
                
                {files.length === 0 ? (
                  <div className="text-center py-20 bg-[#19212f]/30 rounded-3xl border border-white/5">
                    <p className="text-gray-400">No hay archivos aquí.</p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                    {files.map((file) => {
                      const isImage = file.file_type?.includes('image');
                      return (
                        <div key={file.id} className="bg-[#19212f] rounded-2xl border border-white/5 shadow-lg overflow-hidden flex flex-col group hover:border-blue-500/30 transition-all">
                          
                          <div className="relative aspect-video bg-[#0f1520] flex items-center justify-center overflow-hidden">
                            {isImage ? (
                              <img src={file.file_url} alt={file.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                            ) : (
                              <FileText className="h-12 w-12 text-gray-600" />
                            )}
                            
                            <div className="absolute top-2 right-2 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button onClick={() => handleDelete(file.id, file.file_url)} className="p-2 bg-red-500/80 hover:bg-red-500 text-white rounded-lg backdrop-blur-sm">
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          <div className="p-4 flex flex-col flex-grow">
                            <div className="flex items-start justify-between gap-2 mb-1">
                              <h3 className="text-brand-cream font-medium text-sm line-clamp-1">{file.name}</h3>
                              <a href={file.file_url} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300 p-1">
                                <Download className="h-4 w-4" />
                              </a>
                            </div>
                            
                            <p className="text-[0.65rem] text-gray-500 mb-3 flex items-center gap-1">
                              <Clock className="h-3 w-3"/> {formatDate(file.updated_at || file.created_at)}
                            </p>
                            
                            <div className="flex items-center gap-1.5 text-[0.7rem] text-blue-400/80 mb-3 bg-blue-500/5 w-fit px-2 py-1 rounded-md">
                              <User className="h-3 w-3" />
                              {file.uploader ? `${file.uploader.first_name} ${file.uploader.last_name}` : "Sistema"}
                            </div>

                            <div className="mt-auto flex items-center justify-between text-xs text-gray-500">
                              <span className="capitalize">{isImage ? <ImageIcon className="h-3 w-3 inline mr-1"/> : <FileText className="h-3 w-3 inline mr-1"/>} {file.file_type?.split('/')[1] || 'Archivo'}</span>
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
      </main>

      {/* MODAL CREAR CARPETA */}
      {isFolderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[#19212f] w-full max-w-sm rounded-3xl border border-white/10 shadow-2xl p-8 relative">
            <button onClick={() => setIsFolderModalOpen(false)} className="absolute top-6 right-6 text-gray-400 hover:text-white"><X className="h-5 w-5" /></button>
            <h2 className="text-2xl font-display font-semibold text-brand-cream mb-6">Nueva Carpeta</h2>
            <form onSubmit={handleCreateFolder} className="space-y-4">
              <div>
                <label className="block text-sm text-gray-400 mb-1">Nombre de la carpeta</label>
                <input required type="text" value={folderName} onChange={e => setFolderName(e.target.value)} placeholder="Ej: Manuales de Marca" className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream focus:border-blue-500" />
              </div>
              <button disabled={uploading} type="submit" className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-4 rounded-xl transition-colors disabled:opacity-50">
                {uploading ? "Creando..." : "Crear Carpeta"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* MODAL SUBIR ARCHIVOS CON BARRA DE PROGRESO */}
      {isFileModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[#19212f] w-full max-w-lg rounded-3xl border border-white/10 shadow-2xl p-8 relative max-h-[90vh] overflow-y-auto">
            <button disabled={uploading} onClick={() => setIsFileModalOpen(false)} className="absolute top-6 right-6 text-gray-400 hover:text-white disabled:opacity-50"><X className="h-5 w-5" /></button>
            <h2 className="text-2xl font-display font-semibold text-brand-cream mb-6">
              Subir a {currentFolder ? currentFolder.name : "Biblioteca"}
            </h2>

            <form onSubmit={handleUpload} className="space-y-4">
              
              <div 
                onClick={() => !uploading && fileInputRef.current?.click()}
                className={`border-2 border-dashed border-white/20 rounded-2xl p-8 text-center transition-colors bg-[#070a12] ${uploading ? 'opacity-50 cursor-not-allowed' : 'hover:border-blue-500 cursor-pointer'}`}
              >
                <div className="text-gray-400">
                  <Plus className="h-8 w-8 mx-auto mb-2" />
                  <p className="text-sm">Haz clic para seleccionar uno o varios archivos</p>
                </div>
              </div>
              <input type="file" multiple ref={fileInputRef} onChange={handleFileSelect} className="hidden" disabled={uploading} />

              {/* LISTA DE ARCHIVOS EN COLA */}
              {filesToUpload.length > 0 && !uploading && (
                <div className="space-y-3 mt-6">
                  <p className="text-sm text-gray-400 font-medium">Archivos en cola ({filesToUpload.length})</p>
                  <div className="max-h-[200px] overflow-y-auto pr-2 space-y-2">
                    {filesToUpload.map((item, index) => (
                      <div key={index} className="flex items-center gap-3 bg-[#070a12] p-3 rounded-xl border border-white/5">
                        <FileText className="h-5 w-5 text-blue-400 shrink-0" />
                        <input 
                          type="text" 
                          value={item.name} 
                          onChange={(e) => {
                            const newQueue = [...filesToUpload];
                            newQueue[index].name = e.target.value;
                            setFilesToUpload(newQueue);
                          }}
                          className="flex-1 bg-transparent border-none text-sm text-brand-cream focus:outline-none focus:ring-0"
                        />
                        <button type="button" onClick={() => removeFileFromQueue(index)} className="text-gray-500 hover:text-red-400">
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* BARRA DE PROGRESO */}
              {uploading && (
                <div className="mt-6 space-y-2">
                  <div className="flex justify-between text-xs text-gray-400">
                    <span>Subiendo archivos...</span>
                    <span>{uploadProgress}%</span>
                  </div>
                  <div className="w-full bg-[#070a12] rounded-full h-2.5 overflow-hidden border border-white/5">
                    <div 
                      className="bg-blue-500 h-2.5 rounded-full transition-all duration-300 ease-out" 
                      style={{ width: `${uploadProgress}%` }}
                    ></div>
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

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  );
}