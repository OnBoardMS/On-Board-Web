// app/panel/loading.tsx
import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-[#070a12]">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="h-10 w-10 text-blue-500 animate-spin" />
        <p className="text-gray-400 text-sm animate-pulse">Cargando página...</p>
      </div>
    </div>
  );
}