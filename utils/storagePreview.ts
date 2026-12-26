// Copias livianas para el panel de las imágenes de los buckets públicos `portfolio` y `avatars`.
// La original nunca se toca: la web pública (y las notificaciones) usan siempre la original.
// - portfolio: "<nombre>.<ext>"          → "previews/<nombre>.jpg"
// - avatars:   "<carpeta>/<nombre>.<ext>" → "<carpeta>/previews/<nombre>.jpg" (Storage solo deja subir a la
//   carpeta propia, así que la copia va dentro de la misma carpeta que la foto)
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/client";
import { makePreview, LONG_CACHE_SECONDS } from "@/utils/imageResize";

const PUBLIC_SEGMENT = "/storage/v1/object/public/";
const PREVIEW_FOLDER = "previews";
const withoutExt = (name: string) => name.replace(/\.[^./]+$/, "");

/** Tamaño de la copia (lado más largo, px) según el bucket */
const PREVIEW_SIDE: Record<string, number> = { portfolio: 720, avatars: 320 };

const PREVIEW_PATH: Record<string, (path: string) => string> = {
  portfolio: (path) => `${PREVIEW_FOLDER}/${withoutExt(path)}.jpg`,
  avatars: (path) => {
    const slash = path.lastIndexOf("/");
    return slash < 0
      ? `${PREVIEW_FOLDER}/${withoutExt(path)}.jpg`
      : `${path.slice(0, slash)}/${PREVIEW_FOLDER}/${withoutExt(path.slice(slash + 1))}.jpg`;
  },
};

/** Bucket, ruta de la copia y URL pública de la copia; null si la imagen no es de un bucket con copias. */
function locate(url: string) {
  const i = url.indexOf(PUBLIC_SEGMENT);
  if (i < 0) return null;
  const rest = url.slice(i + PUBLIC_SEGMENT.length).split("?")[0];
  const slash = rest.indexOf("/");
  if (slash < 0) return null;
  const bucket = rest.slice(0, slash);
  const path = decodeURIComponent(rest.slice(slash + 1));
  const toPreview = PREVIEW_PATH[bucket];
  if (!toPreview || !path || path.split("/").includes(PREVIEW_FOLDER)) return null;
  const previewPath = toPreview(path);
  return { bucket, previewPath, previewUrl: `${url.slice(0, i + PUBLIC_SEGMENT.length)}${bucket}/${previewPath}` };
}

/** URL de la copia liviana (null si no aplica: otra web, blob:, etc.). */
export function previewUrlFor(url: string): string | null {
  return locate(url)?.previewUrl ?? null;
}

/** Crea y sube la copia liviana. Si falla no pasa nada: el panel muestra la original. */
export async function uploadPreview(supabase: SupabaseClient, originalUrl: string, image: Blob) {
  const target = locate(originalUrl);
  const preview = target ? await makePreview(image, PREVIEW_SIDE[target.bucket]) : null;
  if (!target || !preview) return false;
  const { error } = await supabase.storage.from(target.bucket).upload(target.previewPath, preview, {
    upsert: true, contentType: "image/jpeg", cacheControl: LONG_CACHE_SECONDS,
  });
  return !error;
}

// Imágenes subidas antes de existir las copias: se crean al verlas en el panel (una vez por imagen y sesión).
// Solo funciona si quien la ve puede subir a esa carpeta; si no, se sigue viendo la original.
const backfilled = new Set<string>();
export async function backfillPreview(originalUrl: string) {
  if (backfilled.has(originalUrl) || !locate(originalUrl)) return;
  backfilled.add(originalUrl);
  try {
    const res = await fetch(originalUrl);
    if (!res.ok) return;
    await uploadPreview(createClient(), originalUrl, await res.blob());
  } catch {
    // Sin copia: se sigue viendo la original
  }
}
