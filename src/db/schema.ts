import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export interface OrderItemOptionJson {
  group_name?: string;
  option_label?: string;
  price_delta?: number;
}

export const categories = pgTable("categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const products = pgTable("products", {
  id: uuid("id").defaultRandom().primaryKey(),
  categoryId: uuid("category_id")
    .notNull()
    .references(() => categories.id),
  name: text("name").notNull().unique(),
  description: text("description").notNull().default(""),
  basePrice: integer("base_price").notNull(),
  imageUrl: text("image_url"),
  isFeatured: boolean("is_featured").notNull().default(false),
  isAvailable: boolean("is_available").notNull().default(true),
});

export const optionGroups = pgTable("option_groups", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  type: text("type").$type<"single" | "multi">().notNull(),
  isRequired: boolean("is_required").notNull().default(false),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const optionItems = pgTable(
  "option_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => optionGroups.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    priceDelta: integer("price_delta").notNull().default(0),
    isDefault: boolean("is_default").notNull().default(false),
    sortOrder: integer("sort_order").notNull().default(0),
  },
  (table) => [uniqueIndex("option_items_group_label_uidx").on(table.groupId, table.label)],
);

export const productOptionGroups = pgTable(
  "product_option_groups",
  {
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    groupId: uuid("group_id")
      .notNull()
      .references(() => optionGroups.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.productId, table.groupId] })],
);

export const promos = pgTable("promos", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  discountType: text("discount_type").$type<"PERCENT" | "FIXED">().notNull(),
  value: integer("value").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderNo: text("order_no").notNull().unique(),
    trackingToken: text("tracking_token").notNull(),
    idempotencyKey: text("idempotency_key").unique(),
    customerName: text("customer_name").notNull(),
    customerPhone: text("customer_phone").notNull(),
    orderType: text("order_type").$type<"pickup" | "dine_in">().notNull(),
    tableNo: text("table_no"),
    pickupTime: text("pickup_time"),
    note: text("note").notNull().default(""),
    paymentMethod: text("payment_method").$type<"qris" | "cash">().notNull(),
    paymentStatus: text("payment_status")
      .$type<"pending" | "paid" | "failed" | "expired">()
      .notNull(),
    status: text("status")
      .$type<
        | "pending_payment"
        | "paid"
        | "preparing"
        | "ready"
        | "completed"
        | "cancelled"
      >()
      .notNull(),
    promoCode: text("promo_code"),
    subtotal: integer("subtotal").notNull(),
    discount: integer("discount").notNull().default(0),
    total: integer("total").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("idx_orders_status").on(table.status),
    index("idx_orders_order_no").on(table.orderNo),
  ],
);

export const orderItems = pgTable(
  "order_items",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id),
    productName: text("product_name").notNull(),
    qty: integer("qty").notNull(),
    unitPrice: integer("unit_price").notNull(),
    lineTotal: integer("line_total").notNull(),
    optionsJson: jsonb("options_json")
      .$type<OrderItemOptionJson[]>()
      .notNull()
      .default([]),
    note: text("note").notNull().default(""),
  },
  (table) => [index("idx_order_items_order").on(table.orderId)],
);
