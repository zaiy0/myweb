import { Benefits } from "@/components/features/home/Benefits";
import { FaqSection } from "@/components/features/home/FaqSection";
import { Hero } from "@/components/features/home/Hero";
import { LocationSection } from "@/components/features/home/LocationSection";
import { MenuSection } from "@/components/features/menu/MenuSection";
import { getMenu } from "@/services/menuService";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const menu = await getMenu();
  return (
    <>
      <Hero />
      <Benefits />
      <MenuSection menu={menu} />
      <FaqSection />
      <LocationSection />
    </>
  );
}
