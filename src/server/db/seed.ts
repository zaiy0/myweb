import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { hashSecret } from "../lib/auth";
import { FEATURED_PRODUCTS, IDS, SEED_MENU } from "../lib/catalogFallback";
import * as schema from "./schema";

const DEFAULT_PROMOS = [
  { code: "SELA10", discountType: "PERCENT" as const, value: 10 },
];

const DEFAULT_STAFF = [
  {
    name: "Budi Hartono",
    email: "owner@kopikami.id",
    role: "owner" as const,
    password: "password123",
    pin: "123456",
  },
  {
    name: "Tika Wulandari",
    email: "head@kopikami.id",
    role: "head_barista" as const,
    password: "password123",
    pin: "654321",
  },
  {
    name: "Dimas Pratama",
    email: "barista@kopikami.id",
    role: "barista" as const,
    password: "password123",
    pin: "111111",
  },
  {
    name: "Rina Kasir",
    email: "kasir@kopikami.id",
    role: "kasir" as const,
    password: "password123",
    pin: "222222",
  },
];

async function seed(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL belum diatur di .env");
  }

  const pool = new Pool({ connectionString });
  const db = drizzle(pool, { schema });

  try {
    await db.transaction(async (tx) => {
      await tx
        .insert(schema.categories)
        .values(
          SEED_MENU.categories.map((c) => ({
            id: c.id!,
            name: c.name!,
            sortOrder: c.sort_order ?? 0,
          })),
        )
        .onConflictDoNothing();

      for (const [groupIndex, group] of SEED_MENU.option_groups.entries()) {
        await tx
          .insert(schema.optionGroups)
          .values({
            id: group.id!,
            name: group.name!,
            type: group.type!,
            isRequired: group.is_required ?? false,
            sortOrder: groupIndex,
          })
          .onConflictDoNothing();

        const items = group.items ?? [];
        if (items.length > 0) {
          await tx
            .insert(schema.optionItems)
            .values(
              items.map((item, itemIndex) => ({
                id: item.id!,
                groupId: group.id!,
                label: item.label!,
                priceDelta: item.price_delta ?? 0,
                isDefault: item.is_default ?? false,
                sortOrder: itemIndex,
              })),
            )
            .onConflictDoNothing();
        }
      }

      for (const product of SEED_MENU.products) {
        await tx
          .insert(schema.products)
          .values({
            id: product.id,
            categoryId: product.category_id!,
            name: product.name,
            description: product.description ?? "",
            basePrice: product.base_price,
            isFeatured: FEATURED_PRODUCTS.has(product.name),
            isAvailable: product.available,
          })
          .onConflictDoNothing();

        const groupIds = product.option_group_ids ?? [];
        if (groupIds.length > 0) {
          await tx
            .insert(schema.productOptionGroups)
            .values(
              groupIds.map((groupId) => ({
                productId: product.id,
                groupId,
              })),
            )
            .onConflictDoNothing();
        }
      }

      await tx
        .insert(schema.promos)
        .values(
          DEFAULT_PROMOS.map((p) => ({
            code: p.code,
            discountType: p.discountType,
            value: p.value,
            isActive: true,
          })),
        )
        .onConflictDoNothing();

      await tx
        .insert(schema.staffUsers)
        .values(
          DEFAULT_STAFF.map((u) => ({
            name: u.name,
            email: u.email,
            role: u.role,
            isActive: true,
            passwordHash: hashSecret(u.password),
            pinHash: hashSecret(u.pin),
          })),
        )
        .onConflictDoNothing();
    });

    console.log("Seed Kopi Kami (Drizzle ORM) selesai. IDs:", Object.keys(IDS).length);
  } finally {
    await pool.end();
  }
}

seed().catch((error) => {
  console.error("Seed gagal:", error);
  process.exit(1);
});
