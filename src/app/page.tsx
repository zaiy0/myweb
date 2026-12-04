import { Benefits } from "@/components/features/home/Benefits";
import { FaqSection } from "@/components/features/home/FaqSection";
import { FavoritesCarousel } from "@/components/features/home/FavoritesCarousel";
import { Hero } from "@/components/features/home/Hero";
import { LocationSection } from "@/components/features/home/LocationSection";
import { MenuSection } from "@/components/features/menu/MenuSection";
import { ProductSheet } from "@/components/features/menu/ProductSheet";
import { getV1Menu } from "@/services/v1MenuService";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const menu = await getV1Menu();
  return (
    <>
      <Hero />
      <Benefits />
      <FavoritesCarousel products={menu.products} />
      <MenuSection menu={menu} />
      <FaqSection />
      <LocationSection />
      <ProductSheet optionGroups={menu.option_groups} />
    </>
  );
}
