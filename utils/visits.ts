// utils/visits.ts
// Agenda: una visita puede tener varios responsables (visits.assigned_ids).

/** Nombres de los responsables: los dos primeros y "+N" si hay más. */
export function assigneeLabel(ids: string[] | null | undefined, names: Record<string, string>) {
  const list = (ids || []).map((id) => names[id]).filter(Boolean);
  return list.length > 2 ? `${list.slice(0, 2).join(", ")} +${list.length - 2}` : list.join(", ");
}
