import {
  findAllCategories,
  findAllOptions,
  findAllProducts,
  setProductAvailability,
} from "@/repositories/productRepository";
import type { Menu } from "@/types";

export async function getMenu(): Promise<Menu> {
  const [categories, products, options] = await Promise.all([
    findAllCategories(),
    findAllProducts(),
    findAllOptions(),
  ]);
  return { categories, products, options };
}

export async function toggleProductAvailability(
  productId: number,
  isAvailable: boolean,
): Promise<void> {
  await setProductAvailability(productId, isAvailable);
}
