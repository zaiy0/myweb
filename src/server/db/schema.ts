import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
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

export interface OrderCancelJson {
  reason: string;
  note?: string;
  by: string;
  at: string;
  refund_required: boolean;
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
  isPromo: boolean("is_promo").notNull().default(false),
  discountPercent: integer("discount_percent").notNull().default(0),
  costPrice: integer("cost_price").notNull().default(0),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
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
  (table) => [
    uniqueIndex("option_items_group_label_uidx").on(table.groupId, table.label),
  ],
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

export const staffUsers = pgTable("staff_users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  role: text("role")
    .$type<"owner" | "head_barista" | "barista" | "kasir">()
    .notNull(),
  isActive: boolean("is_active").notNull().default(true),
  passwordHash: text("password_hash").notNull(),
  pinHash: text("pin_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const shifts = pgTable(
  "shifts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    cashierId: text("cashier_id").notNull().default(""),
    cashierName: text("cashier_name").notNull(),
    openedAt: timestamp("opened_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    closedAt: timestamp("closed_at", { withTimezone: true }),
    openingCash: integer("opening_cash").notNull().default(0),
    expectedCash: integer("expected_cash").notNull().default(0),
    physicalCash: integer("physical_cash"),
    cashDiff: integer("cash_diff"),
    note: text("note").notNull().default(""),
  },
  (table) => [index("idx_shifts_opened_at").on(table.openedAt)],
);

export const orders = pgTable(
  "orders",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    orderNo: text("order_no").notNull().unique(),
    trackingToken: text("tracking_token").notNull(),
    source: text("source").$type<"web" | "pos">().notNull().default("web"),
    shiftId: uuid("shift_id").references(() => shifts.id),
    idempotencyKey: text("idempotency_key").unique(),
    idempotencyHash: text("idempotency_hash"),
    customerName: text("customer_name").notNull(),
    customerPhone: text("customer_phone").notNull(),
    orderType: text("order_type").$type<"pickup" | "dine_in">().notNull(),
    tableNo: text("table_no"),
    pickupTime: text("pickup_time"),
    note: text("note").notNull().default(""),
    paymentMethod: text("payment_method").$type<"qris" | "cash">().notNull(),
    paymentStatus: text("payment_status")
      .$type<"pending" | "paid" | "failed" | "expired" | "refunded">()
      .notNull(),
    status: text("status")
      .$type<"pending_payment" | "paid" | "preparing" | "completed" | "cancelled">()
      .notNull(),
    cashReceived: integer("cash_received"),
    changeDue: integer("change_due"),
    confirmedBy: text("confirmed_by"),
    preparedBy: text("prepared_by"),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    cancelJson: jsonb("cancel_json").$type<OrderCancelJson | null>(),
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
    index("idx_orders_shift_id").on(table.shiftId),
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
    costSnapshot: integer("cost_snapshot").notNull().default(0),
    lineTotal: integer("line_total").notNull(),
    optionsJson: jsonb("options_json")
      .$type<OrderItemOptionJson[]>()
      .notNull()
      .default([]),
    note: text("note").notNull().default(""),
  },
  (table) => [index("idx_order_items_order").on(table.orderId)],
);

export const ingredients = pgTable(
  "ingredients",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    key: text("key").notNull().unique(),
    name: text("name").notNull(),
    unit: text("unit").notNull(),
    costPerUnit: doublePrecision("cost_per_unit").notNull().default(0),
    currentStock: doublePrecision("current_stock").notNull().default(0),
    minStock: doublePrecision("min_stock").notNull().default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    check(
      "ingredients_current_stock_non_negative",
      sql`${table.currentStock} >= 0`,
    ),
  ],
);

export const productRecipes = pgTable(
  "product_recipes",
  {
    productId: uuid("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    ingredientId: uuid("ingredient_id")
      .notNull()
      .references(() => ingredients.id, { onDelete: "cascade" }),
    qty: doublePrecision("qty").notNull(),
  },
  (table) => [primaryKey({ columns: [table.productId, table.ingredientId] })],
);

export const wasteLogs = pgTable(
  "waste_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    ingredientId: uuid("ingredient_id")
      .notNull()
      .references(() => ingredients.id),
    qty: doublePrecision("qty").notNull(),
    reason: text("reason").notNull(),
    reportedBy: text("reported_by").notNull(),
    status: text("status")
      .$type<"pending" | "approved" | "rejected">()
      .notNull()
      .default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("idx_waste_logs_status").on(table.status)],
);
