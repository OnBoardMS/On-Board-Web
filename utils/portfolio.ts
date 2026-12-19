// utils/portfolio.ts
import { createClient } from "@supabase/supabase-js";

export type PortfolioItem = {
  id: string; category: 'identidad' | 'audiovisual';
  pretitle: string | null; title: string; description: string | null;
  cover_image: string | null; youtube_url: string | null; gallery_images: string[];
  pretitle_en: string | null; title_en: string | null; description_en: string | null;
  cover_image_en: string | null; gallery_images_en: string[];
  sort_order: number;
};

const PORTFOLIO_COLUMNS =
  "id, category, pretitle, title, description, cover_image, youtube_url, gallery_images, " +
  "pretitle_en, title_en, description_en, cover_image_en, gallery_images_en, sort_order";

/**
 * Portafolio público para la landing y /portafolio, leído desde el servidor.
 * Usa la anon key sin cookies (la lectura es pública por RLS), así la página
 * puede guardarse en caché y regenerarse con `revalidate`.
 */
export async function getPortfolioItems(): Promise<PortfolioItem[]> {
  const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const { data, error } = await supabase
    .from("portfolio_items")
    .select(PORTFOLIO_COLUMNS)
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("Error al cargar el portafolio:", error.message);
    return [];
  }
  return (data ?? []) as unknown as PortfolioItem[];
}
