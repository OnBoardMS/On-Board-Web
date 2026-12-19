// app/panel/loading.tsx
import { Loader2 } from "lucide-react";

export default function Loading() {
  return (
    <div className="flex h-full w-full items-center justify-center bg-panel-bg">
      <div className="flex flex-col items-center gap-4">
        <Loader2 className="h-7 w-7 text-blue-400 animate-spin" strokeWidth={1.8} />
        <p className="text-panel-muted text-sm">Cargando página...</p>
      </div>
    </div>
  );
}