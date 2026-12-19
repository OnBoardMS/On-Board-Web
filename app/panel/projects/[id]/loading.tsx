// app/panel/projects/[id]/loading.tsx
import { Loader2 } from "lucide-react";

export default function LoadingProject() {
  return (
    <div className="flex h-[80vh] w-full items-center justify-center bg-panel-bg">
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <Loader2 className="h-7 w-7 text-blue-400 animate-spin" strokeWidth={1.8} />
        </div>
        <p className="text-panel-muted text-sm font-medium">Cargando detalles del proyecto...</p>
      </div>
    </div>
  );
}