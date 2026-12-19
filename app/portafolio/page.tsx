// app/portafolio/page.tsx
import PortfolioPageView from "@/components/PortfolioPageView";
import { getPortfolioItems } from "@/utils/portfolio";

// La página se guarda en caché y se regenera como máximo cada 60 s.
export const revalidate = 60;

export default async function PortfolioPage() {
  const items = await getPortfolioItems();
  return <PortfolioPageView items={items} />;
}
