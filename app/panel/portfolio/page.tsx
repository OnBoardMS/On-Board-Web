// app/panel/portfolio/page.tsx
"use client";

import { useEffect, useState, useMemo } from "react";
import PanelNavbar from "@/components/PanelNavbar";
import Toast from "@/components/Toast";
import { createClient } from "@/utils/supabase/client";
import { useRealtimeRefetch } from "@/hooks/useRealtimeRefetch";
import { useDragReorder, moveItem } from "@/hooks/useDragReorder";
import type { PortfolioItem } from "@/utils/portfolio";
import { listPortfolioItems, deletePortfolioItem, savePortfolioOrder } from "@/utils/portfolioAdmin";
import PortfolioCard from "@/components/portfolio-admin/PortfolioCard";
import PortfolioFormModal from "@/components/portfolio-admin/PortfolioFormModal";
import DeletePortfolioDialog from "@/components/portfolio-admin/DeletePortfolioDialog";
import { Plus, Image as ImageIcon, Video, GripVertical } from "lucide-react";

export default function PortfolioAdminPage() {
  const [activeTab, setActiveTab] = useState<'identidad' | 'audiovisual'>('identidad');
  const [items, setItems] = useState<PortfolioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const supabase = useMemo(() => createClient(), []);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PortfolioItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => { fetchItems(); }, []);

  const fetchItems = async (showLoading = true) => {
    if (showLoading) setLoading(true);
    const data = await listPortfolioItems(supabase);
    if (data) setItems(data);
    setLoading(false);
  };

  const filteredItems = useMemo(
    () => items.filter(item => item.category === activeTab).sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [items, activeTab]
  );

  const cards = useDragReorder(filteredItems.map(i => i.id), "1.5rem");

  // Tiempo real: si otro usuario crea, edita, borra o reordena, se ve al instante.
  // No recarga mientras arrastras una tarjeta.
  useRealtimeRefetch("portfolio", [{ table: "portfolio_items" }], () => {
    if (!cards.dragKeyRef.current) fetchItems(false);
  });

  const openCreateModal = () => {
    setEditingItem(null);
    setIsModalOpen(true);
  };

  const openEditModal = (item: PortfolioItem) => {
    setEditingItem(item);
    setIsModalOpen(true);
  };

  const handleSaved = (message: string) => {
    setToast({ message, type: 'success' });
    setIsModalOpen(false);
    fetchItems();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    await deletePortfolioItem(supabase, deleteTarget);
    setDeleteTarget(null);
    setIsDeleting(false);
    fetchItems();
    setToast({ message: 'Proyecto eliminado', type: 'success' });
  };

  const handleItemDrop = async (fromId: string, toId: string) => {
    const fromIdx = filteredItems.findIndex(i => i.id === fromId);
    const toIdx = filteredItems.findIndex(i => i.id === toId);
    if (fromIdx < 0 || toIdx < 0) return;

    const orderMap: Record<string, number> = {};
    moveItem(filteredItems, fromIdx, toIdx).forEach((item, idx) => { orderMap[item.id] = idx; });

    // Optimistic UI
    setItems(prev => prev.map(item =>
      orderMap[item.id] !== undefined ? { ...item, sort_order: orderMap[item.id] } : item
    ));

    // Persistir (con verificación de error)
    const error = await savePortfolioOrder(supabase, orderMap);
    if (error) {
      console.error('Error al guardar el orden:', error);
      setToast({ message: 'Error al guardar el orden', type: 'error' });
      fetchItems(); // revierte al estado real
    }
  };

  // Celular: flechas ↑ ↓ (mismo guardado que el arrastre). La tarjeta movida se resalta
  // un momento y se mantiene a la vista.
  const [movedId, setMovedId] = useState<string | null>(null);
  const moveByArrow = (fromId: string, toId: string) => {
    handleItemDrop(fromId, toId);
    setMovedId(fromId);
  };
  useEffect(() => {
    if (!movedId) return;
    document.querySelector<HTMLElement>(`[data-drag-key="${movedId}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const t = setTimeout(() => setMovedId(null), 700);
    return () => clearTimeout(t);
  }, [movedId, items]);

  const nextSortOrder =
    items.filter(i => i.category === activeTab).reduce((max, i) => Math.max(max, i.sort_order ?? 0), 0) + 1;

  return (
    <>
      <PanelNavbar title="Gestión de Portafolio" />

      <div className="px-4 pt-8 pb-24 md:px-10 md:py-10 max-w-[1280px] mx-auto w-full">
        <div className="flex flex-col md:flex-row justify-between items-stretch md:items-center gap-3 md:gap-4 mb-6">
          <div className="flex w-full md:w-auto bg-panel-surface p-1 rounded-xl shadow-card" role="group" aria-label="Categoría">
            <button onClick={() => setActiveTab('identidad')} className={`flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-3 md:px-5 py-2 text-[13px] md:text-sm font-medium rounded-lg transition-colors duration-150 ${activeTab === 'identidad' ? 'bg-panel-raised text-brand-cream ring-1 ring-panel-line2' : 'text-panel-muted hover:text-brand-cream'}`}>
              <ImageIcon className="hidden sm:block h-4 w-4" /> Identidad & Visuales
            </button>
            <button onClick={() => setActiveTab('audiovisual')} className={`flex-1 md:flex-none inline-flex items-center justify-center gap-2 px-3 md:px-5 py-2 text-[13px] md:text-sm font-medium rounded-lg transition-colors duration-150 ${activeTab === 'audiovisual' ? 'bg-panel-raised text-brand-cream ring-1 ring-panel-line2' : 'text-panel-muted hover:text-brand-cream'}`}>
              <Video className="hidden sm:block h-4 w-4" /> Producción Audiovisual
            </button>
          </div>

          <button onClick={openCreateModal} className="panel-btn-primary w-full md:w-auto">
            <Plus className="h-4 w-4" /> Nuevo Proyecto
          </button>
        </div>

        <p className="hidden md:flex text-[13px] text-panel-dim mb-4 items-center gap-2">
          <GripVertical className="h-3.5 w-3.5" /> Arrastra las tarjetas para reordenar. Los demás se deslizarán al pasar por encima.
        </p>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => <div key={i} className="aspect-[4/3.4] rounded-2xl bg-panel-surface shadow-card animate-pulse" />)}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="panel-card flex flex-col items-center justify-center py-16 md:py-20 px-6 text-center">
            <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-panel-raised text-panel-dim ring-1 ring-panel-line">
              {activeTab === 'identidad' ? <ImageIcon className="h-6 w-6" /> : <Video className="h-6 w-6" />}
            </span>
            <p className="text-sm text-panel-muted">No hay proyectos en esta categoría.</p>
          </div>
        ) : (
          <div
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 overflow-hidden -m-1 p-1"
            onDragLeave={cards.onContainerDragLeave}
          >
            {filteredItems.map((item, index) => (
              // WRAPPER: fijo, maneja los eventos de drag
              <div key={item.id} draggable {...cards.itemHandlers(item.id, handleItemDrop)}>
                {/* CONTENIDO: este es el que se mueve */}
                <PortfolioCard
                  item={item}
                  index={index}
                  highlighted={cards.dragKey === item.id || cards.hoverKey === item.id || movedId === item.id}
                  style={cards.getStyle(index)}
                  onEdit={() => openEditModal(item)}
                  onDelete={() => setDeleteTarget(item.id)}
                  onMoveUp={index > 0 ? () => moveByArrow(item.id, filteredItems[index - 1].id) : undefined}
                  onMoveDown={index < filteredItems.length - 1 ? () => moveByArrow(item.id, filteredItems[index + 1].id) : undefined}
                />
              </div>
            ))}
          </div>
        )}
      </div>

      {deleteTarget && (
        <DeletePortfolioDialog
          isDeleting={isDeleting}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={confirmDelete}
        />
      )}

      {isModalOpen && (
        <PortfolioFormModal
          supabase={supabase}
          category={activeTab}
          editingItem={editingItem}
          nextSortOrder={nextSortOrder}
          onClose={() => setIsModalOpen(false)}
          onSaved={handleSaved}
          onToast={setToast}
        />
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}
