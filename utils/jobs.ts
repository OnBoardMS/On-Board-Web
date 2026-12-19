// utils/jobs.ts
// Proyectos (tabla `jobs`): tipos, etapas y consultas del panel.
import type { SupabaseClient } from "@supabase/supabase-js";

export type Job = {
  id: string; titulo: string; client_id: string | null; tipo: string;
  assigned_to: string | null; encargado_id: string | null; estado: string;
  prioridad: string; due_date: string | null; detalle: string | null;
  client?: { nombre: string };
  assigned?: { first_name: string; last_name: string };
  encargado?: { first_name: string; last_name: string; color: string | null };
};

export type ClientOption = { id: string; nombre: string };
export type ProfileOption = { id: string; first_name: string; last_name: string; role: string; color: string | null };

export type JobPayload = {
  titulo: string; client_id: string | null; tipo: string;
  assigned_to: string | null; encargado_id: string | null;
  estado: string; prioridad: string; due_date: string | null; detalle: string | null;
};

// OJO: estos valores (etapas, tipos y prioridad Normal/Alta) también están fijados en la BD con
// restricciones CHECK (sql/t7_paso6_jobs_valores_validos.sql). Si agregas o renombras uno, actualiza también la BD.

/** Etapas del tablero, en orden. */
export const JOB_STAGES = ['Por hacer', 'En diseño', 'En revisión', 'Entregado'];

export const JOB_TYPES = [
  'Diseño', 'Impresión', 'Uniformes / franelas', 'Stickers', 'Reel / video',
  'Fotos', 'Jingle / audio', 'Publicación', 'Otro',
];

/** Roles que pueden ser encargados (supervisan) y que reciben los avisos de revisión. */
export const SUPERVISOR_ROLES = ['developer', 'admin', 'supervisor', 'community'];

export const JOB_SELECT = `
    *,
    client:clients(nombre),
    assigned:profiles!jobs_assigned_to_fkey(first_name, last_name),
    encargado:profiles!jobs_encargado_id_fkey(first_name, last_name, color)
  `;

// Orden igual al de la consulta: fecha de entrega ascendente, sin fecha al final
export const sortJobs = (list: Job[]) =>
  [...list].sort((a, b) => {
    if (!a.due_date && !b.due_date) return 0;
    if (!a.due_date) return 1;
    if (!b.due_date) return -1;
    return a.due_date < b.due_date ? -1 : a.due_date > b.due_date ? 1 : 0;
  });

/** Lista de proyectos. Si se pasa `assignedTo`, solo los de esa persona (vista de diseñador). */
export async function listJobs(supabase: SupabaseClient, assignedTo?: string) {
  let query = supabase.from("jobs").select(JOB_SELECT).order("due_date", { ascending: true });
  if (assignedTo) query = query.eq("assigned_to", assignedTo);
  const { data } = await query;
  return (data as Job[] | null) ?? null;
}

/** Un solo proyecto con sus joins (cliente, responsable, encargado), o null si ya no existe. */
export async function getJob(supabase: SupabaseClient, id: string) {
  const { data } = await supabase.from("jobs").select(JOB_SELECT).eq("id", id).maybeSingle();
  return (data as Job | null) ?? null;
}

/** Clientes y perfiles para los buscadores del formulario. */
export async function listJobFormOptions(supabase: SupabaseClient) {
  const { data: clients } = await supabase.from("clients").select("id, nombre").order("nombre");
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, first_name, last_name, role, color")
    .neq("role", "pending")
    .order("first_name");
  return { clients: clients as ClientOption[] | null, profiles: profiles as ProfileOption[] | null };
}

export async function createJob(supabase: SupabaseClient, payload: JobPayload) {
  const { data, error } = await supabase.from("jobs").insert([payload]).select().single();
  return { data: data as { id: string } | null, error };
}

export async function updateJob(supabase: SupabaseClient, id: string, payload: Partial<JobPayload>) {
  const { error } = await supabase.from("jobs").update(payload).eq("id", id);
  return { error };
}

export async function deleteJob(supabase: SupabaseClient, id: string) {
  const { error } = await supabase.from("jobs").delete().eq("id", id);
  return { error };
}

/** Aviso en el panel para una persona. */
export async function notifyUser(supabase: SupabaseClient, userId: string, title: string, message: string, link: string) {
  await supabase.from("notifications").insert({ user_id: userId, title, message, link });
}

/** Aviso en el panel para todos los roles supervisores. */
export async function notifyAdmins(supabase: SupabaseClient, title: string, message: string, link: string) {
  const { data } = await supabase.from("profiles").select("id").in("role", SUPERVISOR_ROLES);
  if (data && data.length > 0) {
    await supabase.from("notifications").insert(
      data.map(admin => ({ user_id: admin.id, title, message, link }))
    );
  }
}
