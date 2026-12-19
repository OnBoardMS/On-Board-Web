// utils/profileDiff.ts

/**
 * Compara dos filas de `profiles` ignorando `last_seen_at`.
 * Sirve para no re-renderizar cuando el único cambio es el "visto por última vez".
 */
export function sameProfileIgnoringPresence(
  a: Record<string, any> | null | undefined,
  b: Record<string, any> | null | undefined
): boolean {
  if (!a || !b) return false;
  const keys = Object.keys({ ...a, ...b });
  for (const key of keys) {
    if (key === "last_seen_at") continue;
    if (a[key] !== b[key]) return false;
  }
  return true;
}