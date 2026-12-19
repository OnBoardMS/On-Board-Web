// components/library/DeleteLibraryDialog.tsx
"use client";

import { Trash2 } from "lucide-react";
import type { LibraryTarget } from "@/utils/library";
import { usePanelT } from "@/hooks/usePanelT";

type Props = {
  target: LibraryTarget;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

/** Confirmación para borrar un archivo o una carpeta (con todo su contenido). */
export default function DeleteLibraryDialog({ target, isDeleting, onCancel, onConfirm }: Props) {
  const isFolder = target.type === 'folder';
  const { t } = usePanelT();
  const L = t.library;
  return (
    <div className="panel-overlay z-[60]">
      <div className="panel-modal w-full max-w-sm p-7 text-center">
        <div className="w-14 h-14 bg-state-danger/[0.12] rounded-2xl ring-1 ring-state-danger/25 flex items-center justify-center mx-auto mb-4"><Trash2 className="h-6 w-6 text-state-danger" /></div>
        <h3 className="text-xl font-display font-bold tracking-[-0.01em] text-brand-cream mb-2">{isFolder ? L.deleteFolderTitle : L.deleteFileTitle}</h3>
        <p className="text-sm text-panel-muted mb-6 [overflow-wrap:anywhere]">
          {isFolder ? L.deleteFolderMsg(target.name) : L.deleteFileMsg(target.name)}
        </p>
        <div className="flex gap-3">
          <button onClick={onCancel} className="panel-btn-secondary flex-1 py-3">{t.common.cancel}</button>
          <button onClick={onConfirm} disabled={isDeleting} className="panel-btn-danger flex-1 py-3">{isDeleting ? t.common.deleting : t.common.yesDelete}</button>
        </div>
      </div>
    </div>
  );
}
