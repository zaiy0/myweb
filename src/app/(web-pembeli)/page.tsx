import { Benefits } from "@/components/web-pembeli/home/BenefitsSection";
import { FaqSection } from "@/components/web-pembeli/home/FaqSection";
import { FavoritesCarousel } from "@/components/web-pembeli/home/FavoritesCarousel";
import { Hero } from "@/components/web-pembeli/home/HeroSection";
import { LocationSection } from "@/components/web-pembeli/home/LocationSection";
import { MenuSection } from "@/components/web-pembeli/menu/MenuCatalog";
import { ProductSheet } from "@/components/web-pembeli/menu/ProductOptionSheet";
import { hydrateFromDatabase } from "@/server/repositories/dbPersistence";
import { getV1Menu } from "@/server/services/web-pembeli/customerMenuService";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  await hydrateFromDatabase();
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
