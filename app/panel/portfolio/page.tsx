// app/panel/portfolio/page.tsx
"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { 
  Plus, X, Loader2, Image as ImageIcon, Video, Trash2, 
  Pencil, UploadCloud, Link as LinkIcon 
} from "lucide-react";

type PortfolioItem = {
  id: string;
  category: 'identidad' | 'audiovisual';
  pretitle: string | null;
  title: string;
  description: string | null;
  cover_image: string | null;
  youtube_url: string | null;
  gallery_images: string[];
};

export default function PortfolioAdminPage() {
  const [activeTab, setActiveTab] = useState<'identidad' | 'audiovisual'>('identidad');
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  
  const supabase = useMemo(() => createClient(), []);
  
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PortfolioItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [toast, setToast] = useState<{ message: string, type: "success" | "error" } | null>(null);

  // Formulario
  const [pretitle, setPretitle] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [galleryImages, setGalleryImages] = useState<string[]>([]);

  const coverInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchItems();
  }, []);

  const fetchItems = async () => {
    setLoading(true);
    const { data } = await supabase.from('portfolio_items').select('*').order('created_at', { ascending: false });
    if (data) setItems(data as PortfolioItem[]);
    setLoading(false);
  };

  const getYouTubeCover = (url: string) => {
    if (!url) return "";
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
    const match = url.match(regExp);
    const videoId = (match && match[2].length === 11) ? match[2] : null;
    return videoId ? `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg` : "";
  };

  useEffect(() => {
    if (activeTab === 'audiovisual' && youtubeUrl) {
      const cover = getYouTubeCover(youtubeUrl);
      if (cover) setCoverImage(cover);
    }
  }, [youtubeUrl, activeTab]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, isGallery: boolean) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    // 🛡️ BLOQUEAMOS LA INTERFAZ
    setIsUploading(true);

    // Clonamos los archivos a un array normal para evitar que se pierdan al limpiar el input
    const filesArray = Array.from(files);
    const uploadedUrls: string[] = [];

    for (let i = 0; i < filesArray.length; i++) {
      const file = filesArray[i];
      const fileExt = file.name.split('.').pop();
      const fileName = `${Math.random()}.${fileExt}`;

      const { error } = await supabase.storage.from('portfolio').upload(fileName, file);
      if (!error) {
        const { data } = supabase.storage.from('portfolio').getPublicUrl(fileName);
        uploadedUrls.push(data.publicUrl);
      }
    }

    if (isGallery) {
      setGalleryImages(prev => [...prev, ...uploadedUrls]);
    } else if (uploadedUrls.length > 0) {
      setCoverImage(uploadedUrls[0]);
    }
    
    // Limpiamos el input DESPUÉS de haber procesado todo
    e.target.value = '';

    // 🔓 DESBLOQUEAMOS LA INTERFAZ
    setIsUploading(false);
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setPretitle(""); setTitle(""); setDescription(""); 
    setCoverImage(""); setYoutubeUrl(""); setGalleryImages([]);
    setIsModalOpen(true);
  };

  const openEditModal = (item: PortfolioItem) => {
    setEditingItem(item);
    setPretitle(item.pretitle || ""); setTitle(item.title); setDescription(item.description || "");
    setCoverImage(item.cover_image || ""); setYoutubeUrl(item.youtube_url || ""); setGalleryImages(item.gallery_images || []);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading) return; // Prevención extra
    
    setIsSaving(true);

    const payload = {
      category: activeTab,
      pretitle,
      title,
      description,
      cover_image: coverImage,
      youtube_url: youtubeUrl,
      gallery_images: galleryImages
    };

    if (editingItem) {
      const { error } = await supabase.from('portfolio_items').update(payload).eq('id', editingItem.id);
      if (error) setToast({ message: "Error al actualizar", type: "error" });
      else { setToast({ message: "Proyecto actualizado", type: "success" }); setIsModalOpen(false); fetchItems(); }
    } else {
      const { error } = await supabase.from('portfolio_items').insert([payload]);
      if (error) setToast({ message: "Error al crear", type: "error" });
      else { setToast({ message: "Proyecto creado", type: "success" }); setIsModalOpen(false); fetchItems(); }
    }
    setIsSaving(false);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    await supabase.from('portfolio_items').delete().eq('id', deleteTarget);
    setDeleteTarget(null);
    setIsDeleting(false);
    fetchItems();
    setToast({ message: "Proyecto eliminado", type: "success" });
  };

  const filteredItems = items.filter(item => item.category === activeTab);

  return (
    <>
      <PanelNavbar title="Gestión de Portafolio" />
      
      <div className="p-8 max-w-[1400px] mx-auto w-full">
        
        {/* Pestañas */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-8">
          <div className="flex bg-[#19212f] p-1.5 rounded-xl border border-white/5">
            <button onClick={() => setActiveTab('identidad')} className={`flex items-center gap-2 px-6 py-2.5 text-sm font-medium rounded-lg transition-all ${activeTab === 'identidad' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}`}>
              <ImageIcon className="h-4 w-4" /> Identidad & Visuales
            </button>
            <button onClick={() => setActiveTab('audiovisual')} className={`flex items-center gap-2 px-6 py-2.5 text-sm font-medium rounded-lg transition-all ${activeTab === 'audiovisual' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}`}>
              <Video className="h-4 w-4" /> Producción Audiovisual
            </button>
          </div>

          <button onClick={openCreateModal} className="flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white px-4 py-2.5 rounded-xl text-sm font-medium transition-colors shadow-lg shadow-blue-600/20">
            <Plus className="h-4 w-4" /> Nuevo Proyecto
          </button>
        </div>

        {/* Grid de Proyectos */}
        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="w-10 h-10 text-blue-500 animate-spin" /></div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-20 bg-[#19212f]/30 rounded-3xl border border-white/5">
            <p className="text-gray-400">No hay proyectos en esta categoría.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map(item => (
              <div key={item.id} className="bg-[#19212f] rounded-3xl overflow-hidden border border-white/5 group hover:border-blue-500/30 transition-all">
                <div className="relative aspect-video bg-black/50">
                  {item.cover_image && <img src={item.cover_image} className="w-full h-full object-cover" />}
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 backdrop-blur-sm">
                    <button onClick={() => openEditModal(item)} className="p-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl transition-colors"><Pencil className="h-5 w-5" /></button>
                    <button onClick={() => setDeleteTarget(item.id)} className="p-3 bg-red-600 hover:bg-red-500 text-white rounded-xl transition-colors"><Trash2 className="h-5 w-5" /></button>
                  </div>
                </div>
                <div className="p-5">
                  <p className="text-xs font-bold text-blue-400 uppercase tracking-wider mb-1">{item.pretitle || 'Sin pretítulo'}</p>
                  <h3 className="text-lg font-bold text-brand-cream mb-2 line-clamp-1">{item.title}</h3>
                  <p className="text-sm text-gray-400 line-clamp-2">{item.description || 'Sin descripción'}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* MODAL DE ELIMINAR */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#19212f] w-full max-w-sm rounded-3xl border border-white/10 shadow-2xl p-8 text-center">
            <Trash2 className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-brand-cream mb-2">¿Eliminar proyecto?</h3>
            <p className="text-sm text-gray-400 mb-6">Esta acción borrará el proyecto del portafolio público.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-brand-cream font-medium rounded-xl">Cancelar</button>
              <button onClick={confirmDelete} className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white font-medium rounded-xl">Sí, eliminar</button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CREAR/EDITAR */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="bg-[#19212f] w-full max-w-2xl rounded-3xl border border-white/10 shadow-2xl p-8 relative max-h-[90vh] overflow-y-auto animate-in zoom-in-95">
            
            {/* 👇 OVERLAY DE CARGA (Bloquea todo el modal) */}
            {isUploading && (
              <div className="absolute inset-0 z-50 bg-[#19212f]/90 backdrop-blur-sm rounded-3xl flex flex-col items-center justify-center animate-in fade-in duration-200">
                <Loader2 className="w-12 h-12 text-blue-500 animate-spin mb-4" />
                <h3 className="text-xl font-bold text-brand-cream mb-2">Subiendo imágenes...</h3>
                <p className="text-sm text-gray-400">Por favor, no cierres esta ventana.</p>
              </div>
            )}

            <button onClick={() => !isUploading && setIsModalOpen(false)} className="absolute top-6 right-6 text-gray-400 hover:text-white disabled:opacity-50" disabled={isUploading}>
              <X className="h-5 w-5" />
            </button>
            <h2 className="text-2xl font-display font-semibold text-brand-cream mb-6">
              {editingItem ? "Editar Proyecto" : "Nuevo Proyecto"} - {activeTab === 'identidad' ? 'Identidad' : 'Audiovisual'}
            </h2>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Pretítulo</label>
                  <input type="text" value={pretitle} onChange={e => setPretitle(e.target.value)} placeholder="Ej: Producción Audiovisual" className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream disabled:opacity-50" disabled={isUploading} />
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Título *</label>
                  <input required type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="Nombre del proyecto" className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream disabled:opacity-50" disabled={isUploading} />
                </div>
              </div>

              {activeTab === 'audiovisual' ? (
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Enlace de YouTube *</label>
                  <div className="relative">
                    <LinkIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                    <input required type="url" value={youtubeUrl} onChange={e => setYoutubeUrl(e.target.value)} placeholder="https://youtube.com/watch?v=..." className="w-full bg-[#070a12] border border-white/10 rounded-xl pl-11 pr-4 py-3 text-sm text-brand-cream disabled:opacity-50" disabled={isUploading} />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Descripción</label>
                  <textarea rows={3} value={description} onChange={e => setDescription(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream resize-none disabled:opacity-50" disabled={isUploading} />
                </div>
              )}

              {/* PORTADA */}
              <div>
                <label className="block text-sm text-gray-400 mb-1">Portada</label>
                <div className="flex items-center gap-4">
                  <div 
                    onClick={() => !isUploading && coverInputRef.current?.click()} 
                    className={`cursor-pointer w-32 h-20 bg-[#070a12] border-2 border-dashed border-white/10 rounded-xl flex flex-col items-center justify-center transition-colors overflow-hidden ${isUploading ? 'opacity-50 cursor-not-allowed' : 'hover:border-blue-500'}`}
                  >
                    {coverImage ? (
                      <img src={coverImage} className="w-full h-full object-cover" />
                    ) : (
                      <><UploadCloud className="h-6 w-6 text-gray-500 mb-1" /><span className="text-[10px] text-gray-500">Subir</span></>
                    )}
                  </div>
                  <input type="file" accept="image/*" ref={coverInputRef} onChange={(e) => handleImageUpload(e, false)} className="hidden" disabled={isUploading} />
                  {activeTab === 'audiovisual' && <p className="text-xs text-gray-500 max-w-[200px]">La portada se extrae automáticamente del enlace de YouTube.</p>}
                </div>
              </div>

              {/* GALERÍA DE IMÁGENES */}
              {activeTab === 'identidad' && (
                <div className="pt-4 border-t border-white/5">
                  <label className="block text-sm text-gray-400 mb-2">Galería de Imágenes (Estilo Behance)</label>
                  <div className="flex flex-wrap gap-2 mb-3">
                    {galleryImages.map((img, i) => (
                      <div key={i} className="relative w-20 h-20 rounded-lg overflow-hidden group">
                        <img src={img} className="w-full h-full object-cover" />
                        <button type="button" onClick={() => setGalleryImages(prev => prev.filter((_, idx) => idx !== i))} className="absolute inset-0 bg-red-500/80 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Trash2 className="h-4 w-4 text-white" />
                        </button>
                      </div>
                    ))}
                    
                    {!isUploading && (
                      <button type="button" onClick={() => galleryInputRef.current?.click()} className="w-20 h-20 bg-[#070a12] border-2 border-dashed border-white/10 rounded-lg flex flex-col items-center justify-center hover:border-blue-500 transition-colors">
                        <Plus className="h-5 w-5 text-gray-500" />
                      </button>
                    )}

                    {/* 👇 PLACEHOLDER DE CARGA EN LA GALERÍA */}
                    {isUploading && (
                      <div className="w-20 h-20 bg-[#070a12] border-2 border-dashed border-blue-500/50 rounded-lg flex flex-col items-center justify-center">
                        <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
                      </div>
                    )}
                  </div>
                  <input type="file" accept="image/*" multiple ref={galleryInputRef} onChange={(e) => handleImageUpload(e, true)} className="hidden" disabled={isUploading} />
                </div>
              )}

              <button disabled={isSaving || isUploading} type="submit" className="w-full mt-6 bg-blue-600 hover:bg-blue-500 text-white font-semibold py-4 rounded-xl transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                {isSaving ? <><Loader2 className="h-5 w-5 animate-spin" /> Guardando...</> : isUploading ? "Espera a que suban las imágenes..." : "Guardar Proyecto"}
              </button>
            </form>
          </div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}