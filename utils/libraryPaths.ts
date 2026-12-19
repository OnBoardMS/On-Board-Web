// utils/libraryPaths.ts
// Rutas de los objetos del bucket `library` (lo usan el navegador y las rutas /api).

/** Ruta del archivo original en el bucket, a partir de library_files.file_url ("0.4821.png"). */
export const libraryObjectPath = (fileUrl: string) => fileUrl.split('/').pop()?.split('?')[0] ?? '';

/**
 * Ruta de su miniatura ("thumbs/0.4821.jpg"): una copia pequeña (máx. 480 px) que puede ver
 * cualquier usuario del panel para saber qué va a pedir, sin acceso al original.
 */
export function thumbPathFor(fileUrl: string) {
  const path = libraryObjectPath(fileUrl);
  return path ? `thumbs/${path.replace(/\.[^.]+$/, '')}.jpg` : '';
}
