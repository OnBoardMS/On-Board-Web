// components/portfolio-admin/PortfolioFormModal.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { Plus, X, Loader2, Trash2, UploadCloud, Link as LinkIcon, GripVertical, Languages } from "lucide-react";
import type { PortfolioItem } from "@/utils/portfolio";
import { createPortfolioItem, updatePortfolioItem, uploadPortfolioImage, type PortfolioPayload } from "@/utils/portfolioAdmin";
import { useDragReorder, moveItem } from "@/hooks/useDragReorder";

type ToastMsg = { message: string; type: 'success' | 'error' };

type Props = {
  supabase: SupabaseClient;
  category: 'identidad' | 'audiovisual';
  editingItem: PortfolioItem | null;
  /** sort_order para un proyecto nuevo (último de su categoría + 1). */
  nextSortOrder: number;
  onClose: () => void;
  /** Se llama tras guardar con éxito, con el mensaje del toast. */
  onSaved: (message: string) => void;
  onToast: (toast: ToastMsg) => void;
};

const getYouTubeCover = (url: string) => {
  if (!url) return "";
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  const videoId = (match && match[2].length === 11) ? match[2] : null;
  return videoId ? `https://img.youtube.com/vi/${videoId}/maxresdefault.jpg` : "";
};

const isYouTubeThumbnail = (url: string) => url.startsWith("https://img.youtube.com/vi/");

/** Modal de crear / editar proyecto. Se monta al abrirse, así su estado empieza limpio cada vez. */
export default function PortfolioFormModal({ supabase, category, editingItem, nextSortOrder, onClose, onSaved, onToast }: Props) {
  const [editLang, setEditLang] = useState<'es' | 'en'>('es');
  const [isSaving, setIsSaving] = useState(false);
  const [isUploading, setIsUploading] = useState(false);

  const [pretitle, setPretitle] = useState(editingItem?.pretitle || "");
  const [title, setTitle] = useState(editingItem?.title || "");
  const [description, setDescription] = useState(editingItem?.description || "");
  const [coverImage, setCoverImage] = useState(editingItem?.cover_image || "");
  const [youtubeUrl, setYoutubeUrl] = useState(editingItem?.youtube_url || "");
  const [galleryImages, setGalleryImages] = useState<string[]>(editingItem?.gallery_images || []);
  const [pretitleEn, setPretitleEn] = useState(editingItem?.pretitle_en || "");
  const [titleEn, setTitleEn] = useState(editingItem?.title_en || "");
  const [descriptionEn, setDescriptionEn] = useState(editingItem?.description_en || "");
  const [coverImageEn, setCoverImageEn] = useState(editingItem?.cover_image_en || "");
  const [galleryImagesEn, setGalleryImagesEn] = useState<string[]>(editingItem?.gallery_images_en || []);

  const coverInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const coverInputEnRef = useRef<HTMLInputElement>(null);
  const galleryInputEnRef = useRef<HTMLInputElement>(null);

  // Portada automática desde el enlace de YouTube: al cambiar el enlace se actualiza
  // si la portada está vacía o es una miniatura de YouTube. Una portada subida a mano se respeta.
  useEffect(() => {
    if (category === 'audiovisual' && youtubeUrl) {
      const cover = getYouTubeCover(youtubeUrl);
      if (cover) {
        const replace = (prev: string) => (!prev || isYouTubeThumbnail(prev) ? cover : prev);
        setCoverImage(replace);
        setCoverImageEn(replace);
      }
    }
  }, [youtubeUrl, category]);

  const currentGallery = editLang === 'es' ? galleryImages : galleryImagesEn;
  const setCurrentGallery = (arr: string[]) => {
    if (editLang === 'es') setGalleryImages(arr);
    else setGalleryImagesEn(arr);
  };
  const currentCover = editLang === 'es' ? coverImage : coverImageEn;
  const coverRef = editLang === 'es' ? coverInputRef : coverInputEnRef;
  const galleryRef = editLang === 'es' ? galleryInputRef : galleryInputEnRef;

  const gallery = useDragReorder(currentGallery.map((_, i) => i), "0.5rem");
  const handleGalleryDrop = (fromIdx: number, toIdx: number) => {
    setCurrentGallery(moveItem(currentGallery, fromIdx, toIdx));
  };

  const removeGalleryImage = (idx: number) => {
    setCurrentGallery(currentGallery.filter((_, i) => i !== idx));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, isGallery: boolean) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setIsUploading(true);

    const uploadedUrls: string[] = [];
    for (const file of Array.from(files)) {
      const url = await uploadPortfolioImage(supabase, file);
      if (!url) {
        onToast({ message: `Error al subir ${file.name}`, type: 'error' });
        continue;
      }
      uploadedUrls.push(url);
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

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isUploading) return;
    setIsSaving(true);

    const payload: PortfolioPayload = {
      category,
      pretitle, title, description, cover_image: coverImage, youtube_url: youtubeUrl, gallery_images: galleryImages,
      pretitle_en: pretitleEn || null, title_en: titleEn || null, description_en: descriptionEn || null,
      cover_image_en: coverImageEn || null, gallery_images_en: galleryImagesEn,
    };

    if (editingItem) {
      const { error } = await updatePortfolioItem(supabase, editingItem.id, payload);
      if (error) onToast({ message: 'Error al actualizar', type: 'error' });
      else onSaved('Proyecto actualizado');
    } else {
      const { error } = await createPortfolioItem(supabase, payload, nextSortOrder);
      if (error) onToast({ message: 'Error al crear', type: 'error' });
      else onSaved('Proyecto creado');
    }
    setIsSaving(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <div className="bg-[#19212f] w-full max-w-2xl rounded-3xl border border-white/10 shadow-2xl p-8 relative max-h-[90vh] overflow-y-auto">
        {isUploading && (
          <div className="absolute inset-0 z-50 bg-[#19212f]/90 backdrop-blur-sm rounded-3xl flex flex-col items-center justify-center">
            <Loader2 className="w-12 h-12 text-blue-500 animate-spin mb-4" />
            <h3 className="text-xl font-bold text-brand-cream mb-2">Subiendo imágenes...</h3>
            <p className="text-sm text-gray-400">Por favor, no cierres esta ventana.</p>
          </div>
        )}

        <button onClick={() => !isUploading && onClose()} className="absolute top-6 right-6 text-gray-400 hover:text-white" disabled={isUploading}>
          <X className="h-5 w-5" />
        </button>
        <h2 className="text-2xl font-display font-semibold text-brand-cream mb-6">
          {editingItem ? "Editar Proyecto" : "Nuevo Proyecto"} - {category === 'identidad' ? 'Identidad' : 'Audiovisual'}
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

          {category === 'audiovisual' ? (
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
              {category === 'audiovisual' && <p className="text-xs text-gray-500 max-w-[200px]">Se extrae automáticamente del enlace de YouTube.</p>}
            </div>
          </div>

          {category === 'identidad' && (
            <div className="pt-4 border-t border-white/5">
              <label className="block text-sm text-gray-400 mb-2">Galería de Imágenes {editLang === 'en' ? '(EN)' : '(ES)'}</label>
              <p className="text-[11px] text-gray-500 mb-2 flex items-center gap-1"><GripVertical className="h-3 w-3" /> Arrastra para reordenar. Los demás se deslizarán.</p>
              <div className="flex flex-wrap gap-2 mb-3" onDragLeave={gallery.onContainerDragLeave}>
                {currentGallery.map((img, i) => (
                  // WRAPPER: fijo, maneja los eventos de drag
                  <div key={i} draggable={!isUploading} {...gallery.itemHandlers(i, handleGalleryDrop)} className="w-20 h-20">
                    {/* CONTENIDO: este es el que se mueve */}
                    <div
                      style={gallery.getStyle(i)}
                      className={`relative w-full h-full rounded-lg overflow-hidden group cursor-grab active:cursor-grabbing ${
                        gallery.dragKey === i ? 'ring-2 ring-blue-500' : ''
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
  );
}
