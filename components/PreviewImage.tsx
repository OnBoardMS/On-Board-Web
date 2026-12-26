"use client";
import { useState } from "react";
import { previewUrlFor, backfillPreview } from "@/utils/storagePreview";

// Imagen del panel (portafolio, fotos de perfil): muestra la copia liviana, que carga rápido. Si aún no existe,
// muestra la original y crea la copia para la próxima vez. La original no se toca (ver utils/storagePreview.ts).
export default function PreviewImage({ src, alt = "", className }: { src: string; alt?: string; className?: string }) {
  const preview = previewUrlFor(src);
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const showOriginal = !preview || failedFor === src;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={showOriginal ? `o-${src}` : `p-${src}`}
      src={showOriginal ? src : preview}
      alt={alt}
      decoding="async"
      className={className}
      onError={() => {
        if (showOriginal) return;
        setFailedFor(src);
        backfillPreview(src);
      }}
    />
  );
}
