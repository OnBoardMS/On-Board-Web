// app/panel/projects/[id]/loading.tsx
import { Loader2 } from "lucide-react";

export default function LoadingProject() {
  return (
    <div className="flex h-[80vh] w-full items-center justify-center bg-[#070a12] animate-in fade-in duration-300">
      <div className="flex flex-col items-center gap-4">
        <div className="relative">
          <div className="absolute inset-0 bg-blue-500 blur-xl opacity-20 animate-pulse"></div>
          <Loader2 className="h-12 w-12 text-blue-500 animate-spin relative z-10" />
        </div>
        <p className="text-gray-400 text-sm font-medium animate-pulse">Cargando detalles del proyecto...</p>
      </div>
    </div>
  );
}