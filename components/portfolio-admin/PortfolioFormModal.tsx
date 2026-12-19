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
    <div className="panel-overlay z-50">
      <div className="panel-modal w-full max-w-2xl p-6 sm:p-8 relative max-h-[90vh] overflow-y-auto">
        {isUploading && (
          <div className="absolute inset-0 z-50 bg-panel-raised/90 backdrop-blur-sm rounded-[20px] flex flex-col items-center justify-center text-center px-6">
            <Loader2 className="w-10 h-10 text-blue-400 animate-spin mb-4" />
            <h3 className="font-display text-xl font-bold text-brand-cream mb-1.5">Subiendo imágenes...</h3>
            <p className="text-sm text-panel-muted">Por favor, no cierres esta ventana.</p>
          </div>
        )}

        <button onClick={() => !isUploading && onClose()} aria-label="Cerrar" className="panel-icon-btn absolute top-5 right-5" disabled={isUploading}>
          <X className="h-5 w-5" />
        </button>
        <h2 className="text-2xl font-display font-bold tracking-[-0.02em] text-brand-cream mb-1 pr-10">
          {editingItem ? "Editar Proyecto" : "Nuevo Proyecto"}
        </h2>
        <p className="text-sm text-panel-muted mb-6">{category === 'identidad' ? 'Identidad & Visuales' : 'Producción Audiovisual'}</p>

        <div className="inline-flex items-center gap-1 mb-6 p-1 bg-panel-bg rounded-xl ring-1 ring-panel-line" role="group" aria-label="Idioma">
          <Languages className="h-4 w-4 text-panel-dim mx-2" />
          <button
            type="button"
            onClick={() => setEditLang('es')}
            disabled={isUploading}
            className={`px-4 py-1.5 text-sm font-medium rounded-lg transition-colors duration-150 ${editLang === 'es' ? 'bg-panel-raised text-brand-cream ring-1 ring-panel-line2' : 'text-panel-muted hover:text-brand-cream'}`}
          >
            Español
          </button>
          <button
            type="button"
            onClick={() => setEditLang('en')}
            disabled={isUploading}
            className={`px-4 py-1.5 text-sm font-medium rounded-lg transition-colors duration-150 ${editLang === 'en' ? 'bg-panel-raised text-brand-cream ring-1 ring-panel-line2' : 'text-panel-muted hover:text-brand-cream'}`}
          >
            English
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="panel-label">Pretítulo {editLang === 'en' ? '(EN)' : '(ES)'}</label>
              {editLang === 'es' ? (
                <input type="text" value={pretitle} onChange={e => setPretitle(e.target.value)} placeholder="Ej: Producción Audiovisual" className="panel-input" disabled={isUploading} />
              ) : (
                <input type="text" value={pretitleEn} onChange={e => setPretitleEn(e.target.value)} placeholder="Ex: Audiovisual Production" className="panel-input" disabled={isUploading} />
              )}
            </div>
            <div>
              <label className="panel-label">Título {editLang === 'en' ? '(EN)' : '(ES) *'}</label>
              {editLang === 'es' ? (
                <input required type="text" value={title} onChange={e => setTitle(e.target.value)} placeholder="Ej: Hispanos On The Road" className="panel-input" disabled={isUploading} />
              ) : (
                <input type="text" value={titleEn} onChange={e => setTitleEn(e.target.value)} placeholder="Ex: Hispanos On The Road" className="panel-input" disabled={isUploading} />
              )}
            </div>
          </div>

          {category === 'audiovisual' ? (
            <div>
              <label className="panel-label">Enlace de YouTube *</label>
              <div className="relative">
                <LinkIcon className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-panel-dim pointer-events-none" />
                <input required type="url" value={youtubeUrl} onChange={e => setYoutubeUrl(e.target.value)} placeholder="https://youtube.com/watch?v=..." className="panel-input pl-11" disabled={isUploading} />
              </div>
            </div>
          ) : (
            <div>
              <label className="panel-label">Descripción {editLang === 'en' ? '(EN)' : '(ES)'}</label>
              {editLang === 'es' ? (
                <textarea rows={3} value={description} onChange={e => setDescription(e.target.value)} className="panel-input resize-none" disabled={isUploading} />
              ) : (
                <textarea rows={3} value={descriptionEn} onChange={e => setDescriptionEn(e.target.value)} className="panel-input resize-none" disabled={isUploading} />
              )}
            </div>
          )}

          <div>
            <label className="panel-label">Portada {editLang === 'en' ? '(EN)' : '(ES)'}</label>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => !isUploading && coverRef.current?.click()}
                disabled={isUploading}
                aria-label="Subir portada"
                className={`group relative w-36 aspect-video shrink-0 bg-panel-bg rounded-xl border-2 border-dashed border-panel-line2 flex flex-col items-center justify-center overflow-hidden transition-colors duration-150 ${isUploading ? 'opacity-50 cursor-not-allowed' : 'hover:border-blue-400/70'}`}
              >
                {currentCover ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={currentCover} alt="" className="w-full h-full object-cover" />
                    <span className="absolute inset-0 flex items-center justify-center bg-panel-bg/60 opacity-0 group-hover:opacity-100 transition-opacity">
                      <UploadCloud className="h-5 w-5 text-brand-cream" />
                    </span>
                  </>
                ) : (
                  <><UploadCloud className="h-6 w-6 text-panel-dim mb-1" /><span className="text-[11px] text-panel-dim">Subir</span></>
                )}
              </button>
              <input type="file" accept="image/*" ref={coverRef} onChange={(e) => handleImageUpload(e, false)} className="hidden" disabled={isUploading} />
              {category === 'audiovisual' && <p className="text-xs text-panel-dim max-w-[220px]">Se extrae automáticamente del enlace de YouTube.</p>}
            </div>
          </div>

          {category === 'identidad' && (
            <div className="pt-5 border-t border-panel-line">
              <label className="panel-label">Galería de Imágenes {editLang === 'en' ? '(EN)' : '(ES)'}</label>
              <p className="text-xs text-panel-dim mb-3 flex items-center gap-1.5">
                <GripVertical className="h-3.5 w-3.5 shrink-0" />
                <span className="md:hidden">Mantén presionada una imagen y arrástrala para reordenar.</span>
                <span className="hidden md:inline">Arrastra para reordenar. Los demás se deslizarán.</span>
              </p>
              <div className="flex flex-wrap gap-2 mb-1" onDragLeave={gallery.onContainerDragLeave}>
                {currentGallery.map((img, i) => (
                  // WRAPPER: fijo, maneja los eventos de drag
                  <div
                    key={i}
                    draggable={!isUploading}
                    {...gallery.itemHandlers(i, handleGalleryDrop)}
                    onTouchStart={isUploading ? undefined : gallery.touchStartHandler(i, handleGalleryDrop)}
                    onContextMenu={e => e.preventDefault()}
                    className="w-20 h-20 select-none [-webkit-touch-callout:none]"
                  >
                    {/* CONTENIDO: este es el que se mueve */}
                    <div
                      style={gallery.getStyle(i)}
                      className={`relative w-full h-full rounded-lg overflow-hidden group cursor-grab active:cursor-grabbing ring-1 ring-panel-line ${
                        gallery.dragKey === i ? 'ring-2 ring-blue-400' : ''
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img} alt="" className="w-full h-full object-cover pointer-events-none" />
                      <button
                        type="button"
                        onClick={() => removeGalleryImage(i)}
                        aria-label="Quitar imagen"
                        className="absolute top-1 right-1 md:inset-0 md:top-0 md:right-0 h-6 w-6 md:h-auto md:w-auto rounded-md md:rounded-none bg-state-danger/90 md:bg-state-danger/75 flex items-center justify-center md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity"
                      >
                        <Trash2 className="h-3.5 w-3.5 md:h-4 md:w-4 text-[#2a0f0a] md:text-white" />
                      </button>
                    </div>
                  </div>
                ))}
                {!isUploading && (
                  <button type="button" onClick={() => galleryRef.current?.click()} aria-label="Agregar imágenes" className="w-20 h-20 bg-panel-bg rounded-lg border-2 border-dashed border-panel-line2 flex items-center justify-center text-panel-dim hover:border-blue-400/70 hover:text-blue-400 transition-colors">
                    <Plus className="h-5 w-5" />
                  </button>
                )}
                {isUploading && (
                  <div className="w-20 h-20 bg-panel-bg rounded-lg ring-1 ring-blue-400/50 flex items-center justify-center">
                    <Loader2 className="h-5 w-5 text-blue-400 animate-spin" />
                  </div>
                )}
              </div>
              <input type="file" accept="image/*" multiple ref={galleryRef} onChange={(e) => handleImageUpload(e, true)} className="hidden" disabled={isUploading} />
            </div>
          )}

          <button disabled={isSaving || isUploading} type="submit" className="panel-btn-primary w-full mt-2 py-3.5">
            {isSaving ? <><Loader2 className="h-5 w-5 animate-spin" /> Guardando...</> : isUploading ? "Espera a que suban las imágenes..." : "Guardar Proyecto"}
          </button>
        </form>
      </div>
    </div>
  );
}
