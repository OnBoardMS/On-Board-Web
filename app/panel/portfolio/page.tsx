// app/panel/portfolio/page.tsx
"use client";

import { useEffect, useState, useMemo, useRef } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useRealtimeRefetch } from "@/hooks/useRealtimeRefetch";
import {
  Plus, X, Loader2, Image as ImageIcon, Video, Trash2, Pencil,
  UploadCloud, Link as LinkIcon, GripVertical, Languages
} from "lucide-react";

type PortfolioItem = {
  id: string; category: 'identidad' | 'audiovisual';
  pretitle: string | null; title: string; description: string | null;
  cover_image: string | null; youtube_url: string | null; gallery_images: string[];
  pretitle_en: string | null; title_en: string | null; description_en: string | null;
  cover_image_en: string | null; gallery_images_en: string[];
  sort_order: number;
};

export default function PortfolioAdminPage() {
  const [activeTab, setActiveTab] = useState<'identidad' | 'audiovisual'>('identidad');
  const [editLang, setEditLang] = useState<'es' | 'en'>('es');
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = useMemo(() => createClient(), []);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PortfolioItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  const [pretitle, setPretitle] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [coverImage, setCoverImage] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [pretitleEn, setPretitleEn] = useState("");
  const [titleEn, setTitleEn] = useState("");
  const [descriptionEn, setDescriptionEn] = useState("");
  const [coverImageEn, setCoverImageEn] = useState("");
  const [galleryImagesEn, setGalleryImagesEn] = useState<string[]>([]);

  const coverInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const coverInputEnRef = useRef<HTMLInputElement>(null);
  const galleryInputEnRef = useRef<HTMLInputElement>(null);

  const [dragId, setDragId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);
  const dragIdRef = useRef<string | null>(null);
  const [galleryDragIdx, setGalleryDragIdx] = useState<number | null>(null);
  const [galleryHoverIdx, setGalleryHoverIdx] = useState<number | null>(null);

  useEffect(() => { fetchItems(); }, []);

  const fetchItems = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    const { data } = await supabase
      .from('portfolio_items')
      .select('*')
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: false });
    if (data) setItems(data as PortfolioItem[]);
    setLoading(false);
  };

  // Tiempo real: si otro usuario crea, edita, borra o reordena, se ve al instante.
  // No recarga mientras arrastras una tarjeta.
  useRealtimeRefetch("portfolio", [{ table: "portfolio_items" }], () => {
    if (!dragIdRef.current) fetchItems(false);
  });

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
      if (cover) {
        if (!coverImage) setCoverImage(cover);
        if (!coverImageEn) setCoverImageEn(cover);
      }
    }
  }, [youtubeUrl, activeTab]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, isGallery: boolean) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsUploading(true);

    const filesArray = Array.from(files);
    const uploadedUrls: string[] = [];

    for (const file of filesArray) {
      const fileExt = file.name.split('.').pop();
      const fileName = `${crypto.randomUUID()}.${fileExt}`;
      const { error } = await supabase.storage.from('portfolio').upload(fileName, file);
      if (error) {
        console.error('Error al subir imagen:', error);
        setToast({ message: `Error al subir ${file.name}`, type: 'error' });
        continue;
      }
      const { data } = supabase.storage.from('portfolio').getPublicUrl(fileName);
      uploadedUrls.push(data.publicUrl);
    }

    if (isGallery) {
      if (editLang === 'es') setGalleryImages(prev => [...prev, ...uploadedUrls]);
      else setGalleryImagesEn(prev => [...prev, ...uploadedUrls]);
    } else if (uploadedUrls.length > 0) {
      if (editLang === 'es') setCoverImage(uploadedUrls[0]);
      else setCoverImageEn(uploadedUrls[0]);
    }

    e.target.value = '';
    setIsUploading(false);
  };

  const openCreateModal = () => {
    setEditingItem(null);
    setEditLang('es');
    setPretitle(""); setTitle(""); setDescription(""); setCoverImage(""); setYoutubeUrl(""); setGalleryImages([]);
    setPretitleEn(""); setTitleEn(""); setDescriptionEn(""); setCoverImageEn(""); setGalleryImagesEn([]);
    setIsModalOpen(true);
  };

  const openEditModal = (item: PortfolioItem) => {
    setEditingItem(item);
    setEditLang('es');
    setPretitle(item.pretitle || ""); setTitle(item.title); setDescription(item.description || "");
    setCoverImage(item.cover_image || ""); setYoutubeUrl(item.youtube_url || "");
    setGalleryImages(item.gallery_images || []);
    setPretitleEn(item.pretitle_en || ""); setTitleEn(item.title_en || ""); setDescriptionEn(item.description_en || "");
    setCoverImageEn(item.cover_image_en || ""); setGalleryImagesEn(item.gallery_images_en || []);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading) return;
    setIsSaving(true);

    const payload = {
      category: activeTab,
      pretitle, title, description, cover_image: coverImage, youtube_url: youtubeUrl, gallery_images: galleryImages,
      pretitle_en: pretitleEn || null, title_en: titleEn || null, description_en: descriptionEn || null,
      cover_image_en: coverImageEn || null, gallery_images_en: galleryImagesEn,
    };

    if (editingItem) {
      const { error } = await supabase.from('portfolio_items').update(payload).eq('id', editingItem.id);
      if (error) setToast({ message: 'Error al actualizar', type: 'error' });
      else { setToast({ message: 'Proyecto actualizado', type: 'success' }); setIsModalOpen(false); fetchItems(); }
    } else {
      const categoryItems = items.filter(i => i.category === activeTab);
      const maxOrder = categoryItems.reduce((max, i) => Math.max(max, i.sort_order ?? 0), 0);
      const { error } = await supabase.from('portfolio_items').insert([{ ...payload, sort_order: maxOrder + 1 }]);
      if (error) setToast({ message: 'Error al crear', type: 'error' });
      else { setToast({ message: 'Proyecto creado', type: 'success' }); setIsModalOpen(false); fetchItems(); }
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
    setToast({ message: 'Proyecto eliminado', type: 'success' });
  };

  const filteredItems = useMemo(
    () => items.filter(item => item.category === activeTab).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [items, activeTab]
  );

  const draggingIdx = dragId ? filteredItems.findIndex(i => i.id === dragId) : -1;
  const hoverIdx = dropTargetId ? filteredItems.findIndex(i => i.id === dropTargetId) : -1;

  const getCardStyle = (idx: number): React.CSSProperties => {
    const base: React.CSSProperties = { transition: 'transform 200ms ease, opacity 200ms ease' };
    if (draggingIdx === -1 || hoverIdx === -1 || draggingIdx === hoverIdx) return base;
    if (idx === draggingIdx) return { ...base, opacity: 0.4 };
    if (draggingIdx < hoverIdx && idx > draggingIdx && idx <= hoverIdx) {
      return { ...base, transform: 'translateX(calc(-100% - 1.5rem))' };
    }
    if (draggingIdx > hoverIdx && idx < draggingIdx && idx >= hoverIdx) {
      return { ...base, transform: 'translateX(calc(100% + 1.5rem))' };
    }
    return base;
  };

  const resetDrag = () => {
    setDragId(null);
    setDropTargetId(null);
    dragIdRef.current = null;
  };

  const handleItemDrop = async (targetId: string) => {
    const currentDragId = dragIdRef.current;
    if (!currentDragId || currentDragId === targetId) {
      resetDrag();
      return;
    }

    const reordered = filteredItems.slice();
    const fromIdx = reordered.findIndex(i => i.id === currentDragId);
    const toIdx = reordered.findIndex(i => i.id === targetId);

    if (fromIdx < 0 || toIdx < 0) {
      resetDrag();
      return;
    }

    const [removed] = reordered.splice(fromIdx, 1);
    reordered.splice(toIdx, 0, removed);

    const orderMap: Record<string, number> = {};
    reordered.forEach((item, idx) => { orderMap[item.id] = idx; });

    // Optimistic UI
    setItems(prev => prev.map(item =>
      orderMap[item.id] !== undefined ? { ...item, sort_order: orderMap[item.id] } : item
    ));

    resetDrag();

    // Persistir (con verificación de error)
    const results = await Promise.all(
      Object.entries(orderMap).map(([id, order]) =>
        supabase.from('portfolio_items').update({ sort_order: order }).eq('id', id)
      )
    );
    const failed = results.find(r => r.error);
    if (failed) {
      console.error('Error al guardar el orden:', failed.error);
      setToast({ message: 'Error al guardar el orden', type: 'error' });
      fetchItems(); // revierte al estado real
    }
  };

  const currentGallery = editLang === 'es' ? galleryImages : galleryImagesEn;
  const getGalleryStyle = (idx: number): React.CSSProperties => {
    const base: React.CSSProperties = { transition: 'transform 200ms ease, opacity 200ms ease' };
    if (galleryDragIdx === null || galleryHoverIdx === null || galleryDragIdx === galleryHoverIdx) return base;
    if (idx === galleryDragIdx) return { ...base, opacity: 0.4 };
    if (galleryDragIdx < galleryHoverIdx && idx > galleryDragIdx && idx <= galleryHoverIdx) {
      return { ...base, transform: 'translateX(calc(-100% - 0.5rem))' };
    }
    if (galleryDragIdx > galleryHoverIdx && idx < galleryDragIdx && idx >= galleryHoverIdx) {
      return { ...base, transform: 'translateX(calc(100% + 0.5rem))' };
    }
    return base;
  };

  const handleGalleryDrop = (targetIdx: number) => {
    if (galleryDragIdx === null || galleryDragIdx === targetIdx) { setGalleryDragIdx(null); setGalleryHoverIdx(null); return; }
    const arr = [...currentGallery];
    const [removed] = arr.splice(galleryDragIdx, 1);
    arr.splice(targetIdx, 0, removed);
    if (editLang === 'es') setGalleryImages(arr);
    else setGalleryImagesEn(arr);
    setGalleryDragIdx(null);
    setGalleryHoverIdx(null);
  };

  const currentCover = editLang === 'es' ? coverImage : coverImageEn;
  const coverRef = editLang === 'es' ? coverInputRef : coverInputEnRef;
  const galleryRef = editLang === 'es' ? galleryInputRef : galleryInputEnRef;

  const removeGalleryImage = (idx: number) => {
    const arr = currentGallery.filter((_, i) => i !== idx);
    if (editLang === 'es') setGalleryImages(arr);
    else setGalleryImagesEn(arr);
  };

  return (
    <>
      <PanelNavbar title="Gestión de Portafolio" />

      <div className="p-8 max-w-[1400px] mx-auto w-full">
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

        <p className="text-xs text-gray-500 mb-4 flex items-center gap-2">
          <GripVertical className="h-3 w-3" /> Arrastra las tarjetas para reordenar. Los demás se deslizarán al pasar por encima.
        </p>

        {loading ? (
          <div className="flex justify-center py-20"><Loader2 className="w-10 h-10 text-blue-500 animate-spin" /></div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-20 bg-[#19212f]/30 rounded-3xl border border-white/5">
            <p className="text-gray-400">No hay proyectos en esta categoría.</p>
          </div>
        ) : (
          <div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 overflow-hidden"
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropTargetId(null);
            }}
          >
            {filteredItems.map((item, index) => (
              // WRAPPER: fijo, maneja los eventos de drag
              <div
                key={item.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move';
                  e.dataTransfer.setData('text/plain', item.id);
                  dragIdRef.current = item.id;
                  setTimeout(() => setDragId(item.id), 0);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  e.dataTransfer.dropEffect = 'move';
                  if (dropTargetId !== item.id) setDropTargetId(item.id);
                }}
                onDrop={(e) => { e.preventDefault(); handleItemDrop(item.id); }}
                onDragEnd={resetDrag}
              >
                {/* CONTENIDO: este es el que se mueve */}
                <div
                  style={getCardStyle(index)}
                  className={`bg-[#19212f] rounded-3xl overflow-hidden border group cursor-grab active:cursor-grabbing ${
                    dragId === item.id ? 'border-blue-500' :
                    dropTargetId === item.id ? 'border-blue-500' :
                    'border-white/5 hover:border-blue-500/30'
                  }`}
                >
                  <div className="relative aspect-video bg-black/50">
                    {item.cover_image && <img src={item.cover_image} className="w-full h-full object-cover pointer-events-none" />}
                    <div className="absolute top-2 left-2 px-2 py-1 bg-black/70 rounded-md text-xs text-white font-medium">
                      #{index + 1}
                    </div>
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 backdrop-blur-sm">
                      <button onClick={() => openEditModal(item)} className="p-3 bg-blue-600 hover:bg-blue-500 text-white rounded-xl"><Pencil className="h-5 w-5" /></button>
                      <button onClick={() => setDeleteTarget(item.id)} className="p-3 bg-red-600 hover:bg-red-500 text-white rounded-xl"><Trash2 className="h-5 w-5" /></button>
                    </div>
                  </div>
                  <div className="p-5">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="text-xs font-bold text-blue-400 uppercase tracking-wider">{item.pretitle || 'Sin pretítulo'}</p>
                      {item.title_en && <span className="text-[9px] bg-green-500/10 text-green-400 px-1.5 py-0.5 rounded">EN</span>}
                    </div>
                    <h3 className="text-lg font-bold text-brand-cream mb-2 line-clamp-1">{item.title}</h3>
                    <p className="text-sm text-gray-400 line-clamp-2">{item.description || 'Sin descripción'}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {deleteTarget && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[#19212f] w-full max-w-sm rounded-3xl border border-white/10 shadow-2xl p-8 text-center">
            <Trash2 className="h-12 w-12 text-red-500 mx-auto mb-4" />
            <h3 className="text-xl font-bold text-brand-cream mb-2">¿Eliminar proyecto?</h3>
            <p className="text-sm text-gray-400 mb-6">Esta acción borrará el proyecto del portafolio público.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-3 bg-white/5 hover:bg-white/10 text-brand-cream font-medium rounded-xl">Cancelar</button>
              <button onClick={confirmDelete} disabled={isDeleting} className="flex-1 py-3 bg-red-600 hover:bg-red-500 text-white font-medium rounded-xl disabled:opacity-50">
                {isDeleting ? 'Eliminando...' : 'Sí, eliminar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-[#19212f] w-full max-w-2xl rounded-3xl border border-white/10 shadow-2xl p-8 relative max-h-[90vh] overflow-y-auto">
            {isUploading && (
              <div className="absolute inset-0 z-50 bg-[#19212f]/90 backdrop-blur-sm rounded-3xl flex flex-col items-center justify-center">
                <Loader2 className="w-12 h-12 text-blue-500 animate-spin mb-4" />
                <h3 className="text-xl font-bold text-brand-cream mb-2">Subiendo imágenes...</h3>
                <p className="text-sm text-gray-400">Por favor, no cierres esta ventana.</p>
              </div>
            )}

            <button onClick={() => !isUploading && setIsModalOpen(false)} className="absolute top-6 right-6 text-gray-400 hover:text-white" disabled={isUploading}>
              <X className="h-5 w-5" />
            </button>
            <h2 className="text-2xl font-display font-semibold text-brand-cream mb-6">
              {editingItem ? "Editar Proyecto" : "Nuevo Proyecto"} - {activeTab === 'identidad' ? 'Identidad' : 'Audiovisual'}
            </h2>

            <div className="flex items-center gap-2 mb-6 p-1.5 bg-[#0f1520] rounded-xl border border-white/5 w-fit">
              <Languages className="h-4 w-4 text-gray-500 ml-2" />
              <button
                type="button"
                onClick={() => setEditLang('es')}
                disabled={isUploading}
                className={`px-4 py-1.5 text-sm font-medium rounded-lg transition-colors ${editLang === 'es' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}`}
              >
                Español
              </button>
              <button
                type="button"
                onClick={() => setEditLang('en')}
                disabled={isUploading}
                className={`px-4 py-1.5 text-sm font-medium rounded-lg transition-colors ${editLang === 'en' ? 'bg-blue-600 text-white' : 'text-gray-400 hover:text-white'}`}
              >
                English
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Pretítulo {editLang === 'en' ? '(EN)' : '(ES)'}</label>
                  {editLang === 'es' ? (
                    <input type="text" value={pretitle} onChange={e => setPretitle(e.target.value)} placeholder="Ej: Producción Audiovisual" className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream disabled:opacity-50" disabled={isUploading} />
                  ) : (
                    <input type="text" value={pretitleEn} onChange={e => setPretitleEn(e.target.value)} placeholder="Ex: Audiovisual Production" className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream disabled:opacity-50" disabled={isUploading} />
                  )}
                </div>
                <div>
                  <label className="block text-sm text-gray-400 mb-1">Título {editLang === 'en' ? '(EN)' : '(ES) *'}</label>
                  {editLang === 'es' ? (
                    <input required type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="Ej: Hispanos On The Road" className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream disabled:opacity-50" disabled={isUploading} />
                  ) : (
                    <input type="text" value={titleEn} onChange={e => setTitleEn(e.target.value)} placeholder="Ex: Hispanos On The Road" className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream disabled:opacity-50" disabled={isUploading} />
                  )}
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
                  <label className="block text-sm text-gray-400 mb-1">Descripción {editLang === 'en' ? '(EN)' : '(ES)'}</label>
                  {editLang === 'es' ? (
                    <textarea rows={3} value={description} onChange={e => setDescription(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream resize-none disabled:opacity-50" disabled={isUploading} />
                  ) : (
                    <textarea rows={3} value={descriptionEn} onChange={e => setDescriptionEn(e.target.value)} className="w-full bg-[#070a12] border border-white/10 rounded-xl px-4 py-3 text-sm text-brand-cream resize-none disabled:opacity-50" disabled={isUploading} />
                  )}
                </div>
              )}

              <div>
                <label className="block text-sm text-gray-400 mb-1">Portada {editLang === 'en' ? '(EN)' : '(ES)'}</label>
                <div className="flex items-center gap-4">
                  <div
                    onClick={() => !isUploading && coverRef.current?.click()}
                    className={`cursor-pointer w-32 h-20 bg-[#070a12] border-2 border-dashed border-white/10 rounded-xl flex flex-col items-center justify-center overflow-hidden ${isUploading ? 'opacity-50 cursor-not-allowed' : 'hover:border-blue-500'}`}
                  >
                    {currentCover ? <img src={currentCover} className="w-full h-full object-cover" /> : (
                      <><UploadCloud className="h-6 w-6 text-gray-500 mb-1" /><span className="text-[10px] text-gray-500">Subir</span></>
                    )}
                  </div>
                  <input type="file" accept="image/*" ref={coverRef} onChange={(e) => handleImageUpload(e, false)} className="hidden" disabled={isUploading} />
                  {activeTab === 'audiovisual' && <p className="text-xs text-gray-500 max-w-[200px]">Se extrae automáticamente del enlace de YouTube.</p>}
                </div>
              </div>

              {activeTab === 'identidad' && (
                <div className="pt-4 border-t border-white/5">
                  <label className="block text-sm text-gray-400 mb-2">Galería de Imágenes {editLang === 'en' ? '(EN)' : '(ES)'}</label>
                  <p className="text-[11px] text-gray-500 mb-2 flex items-center gap-1"><GripVertical className="h-3 w-3" /> Arrastra para reordenar. Los demás se deslizarán.</p>
                  <div
                    className="flex flex-wrap gap-2 mb-3"
                    onDragLeave={(e) => {
                      if (!e.currentTarget.contains(e.relatedTarget as Node)) setGalleryHoverIdx(null);
                    }}
                  >
                    {currentGallery.map((img, i) => (
                      // WRAPPER: fijo, maneja los eventos de drag
                      <div
                        key={i}
                        draggable={!isUploading}
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData('text/plain', String(i));
                          setTimeout(() => setGalleryDragIdx(i), 0);
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          e.dataTransfer.dropEffect = 'move';
                          if (galleryHoverIdx !== i) setGalleryHoverIdx(i);
                        }}
                        onDrop={(e) => { e.preventDefault(); handleGalleryDrop(i); }}
                        onDragEnd={() => { setGalleryDragIdx(null); setGalleryHoverIdx(null); }}
                        className="w-20 h-20"
                      >
                        {/* CONTENIDO: este es el que se mueve */}
                        <div
                          style={getGalleryStyle(i)}
                          className={`relative w-full h-full rounded-lg overflow-hidden group cursor-grab active:cursor-grabbing ${
                            galleryDragIdx === i ? 'ring-2 ring-blue-500' : ''
                          }`}
                        >
                          <img src={img} className="w-full h-full object-cover pointer-events-none" />
                          <button
                            type="button"
                            onClick={() => removeGalleryImage(i)}
                            className="absolute inset-0 bg-red-500/80 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                          >
                            <Trash2 className="h-4 w-4 text-white" />
                          </button>
                        </div>
                      </div>
                    ))}
                    {!isUploading && (
                      <button type="button" onClick={() => galleryRef.current?.click()} className="w-20 h-20 bg-[#070a12] border-2 border-dashed border-white/10 rounded-lg flex items-center justify-center hover:border-blue-500 transition-colors">
                        <Plus className="h-5 w-5 text-gray-500" />
                      </button>
                    )}
                    {isUploading && (
                      <div className="w-20 h-20 bg-[#070a12] border-2 border-dashed border-blue-500/50 rounded-lg flex items-center justify-center">
                        <Loader2 className="h-5 w-5 text-blue-500 animate-spin" />
                      </div>
                    )}
                  </div>
                  <input type="file" accept="image/*" multiple ref={galleryRef} onChange={(e) => handleImageUpload(e, true)} className="hidden" disabled={isUploading} />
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