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
import { Plus, Loader2, Image as ImageIcon, Video, GripVertical } from "lucide-react";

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

  const nextSortOrder =
    items.filter(i => i.category === activeTab).reduce((max, i) => Math.max(max, i.sort_order ?? 0), 0) + 1;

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
            onDragLeave={cards.onContainerDragLeave}
          >
            {filteredItems.map((item, index) => (
              // WRAPPER: fijo, maneja los eventos de drag
              <div key={item.id} draggable {...cards.itemHandlers(item.id, handleItemDrop)}>
                {/* CONTENIDO: este es el que se mueve */}
                <PortfolioCard
                  item={item}
                  index={index}
                  highlighted={cards.dragKey === item.id || cards.hoverKey === item.id}
                  style={cards.getStyle(index)}
                  onEdit={() => openEditModal(item)}
                  onDelete={() => setDeleteTarget(item.id)}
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
