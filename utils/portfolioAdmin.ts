// utils/portfolioAdmin.ts
// Consultas del panel de portafolio (cliente del navegador, con la sesión del usuario).
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PortfolioItem } from "@/utils/portfolio";
import { uid } from "@/utils/uid";
import { uploadPreview } from "@/utils/storagePreview";

export type PortfolioPayload = Omit<PortfolioItem, "id" | "sort_order">;

export async function listPortfolioItems(supabase: SupabaseClient) {
  const { data } = await supabase
    .from("portfolio_items")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: false });
  return (data as PortfolioItem[] | null) ?? null;
}

export async function createPortfolioItem(supabase: SupabaseClient, payload: PortfolioPayload, sortOrder: number) {
  const { error } = await supabase.from("portfolio_items").insert([{ ...payload, sort_order: sortOrder }]);
  return { error };
}

export async function updatePortfolioItem(supabase: SupabaseClient, id: string, payload: PortfolioPayload) {
  const { error } = await supabase.from("portfolio_items").update(payload).eq("id", id);
  return { error };
}

export async function deletePortfolioItem(supabase: SupabaseClient, id: string) {
  const { error } = await supabase.from("portfolio_items").delete().eq("id", id);
  return { error };
}

/** Guarda el nuevo `sort_order` de cada tarjeta. Devuelve el primer error, si lo hay. */
export async function savePortfolioOrder(supabase: SupabaseClient, orderMap: Record<string, number>) {
  const results = await Promise.all(
    Object.entries(orderMap).map(([id, order]) =>
      supabase.from("portfolio_items").update({ sort_order: order }).eq("id", id)
    )
  );
  return results.find((r) => r.error)?.error ?? null;
}

/** Sube una imagen al bucket `portfolio` y devuelve su URL pública (o null si falla). */
export async function uploadPortfolioImage(supabase: SupabaseClient, file: File) {
  const fileExt = file.name.split(".").pop();
  const fileName = `${uid()}.${fileExt}`;
  const { error } = await supabase.storage.from("portfolio").upload(fileName, file);
  if (error) {
    console.error("Error al subir imagen:", error);
    return null;
  }
  const url = supabase.storage.from("portfolio").getPublicUrl(fileName).data.publicUrl;
  // La original queda tal cual; aparte, la copia liviana que usa el panel para mostrarla
  await uploadPreview(supabase, url, file);
  return url;
}
