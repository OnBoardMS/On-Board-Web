// Copias livianas de imágenes, solo para mostrarlas en el panel. La imagen original siempre se sube tal cual
// (misma calidad y tamaño); una foto del celular o una exportación pesa varios MB y en el panel se ve pequeña,
// por eso tardaba en aparecer. Ver utils/storagePreview.ts.

/** Cada subida usa un nombre de archivo nuevo, así que el archivo nunca cambia: el navegador lo guarda un año. */
export const LONG_CACHE_SECONDS = "31536000";

/** Copia JPEG de la imagen con el lado más largo en `maxSide` px. Null si el navegador no puede leer el formato. */
export async function makePreview(image: Blob, maxSide: number, quality = 0.78, background = "#0b101b"): Promise<Blob | null> {
  try {
    const bitmap = await createImageBitmap(image);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) { bitmap.close?.(); return null; }
    ctx.fillStyle = background; // fondo del panel, para imágenes con transparencia (JPEG no la tiene)
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close?.();
    return await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  } catch {
    return null;
  }
}
