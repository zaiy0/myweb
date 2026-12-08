import { hashSecret, type AdminRole } from "@/lib/adminAuth";

export interface AdminUserRecord {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  is_active: boolean;
  password_hash: string;
  pin_hash: string;
  created_at: string;
}

export interface AdminUserPublic {
  id: string;
  name: string;
  email: string;
  role: AdminRole;
  is_active: boolean;
  created_at: string;
}

export interface AdminIngredientRecord {
  id: string;
  name: string;
  unit: string;
  cost_per_unit: number;
  current_stock: number;
  min_stock: number;
  updated_at: string;
}

export interface ProductRecipeItem {
  ingredient_id: string;
  qty: number;
}

export interface AdminProductRecord {
  id: string;
  name: string;
  category: string;
  price: number;
  photo_url: string;
  is_best_seller: boolean;
  is_available: boolean;
  is_promo: boolean;
  discount_percent: number;
  recipe: ProductRecipeItem[];
  cost_price: number;
  deleted_at: string | null;
}

export interface AdminSaleItemSnapshot {
  product_id: string;
  name: string;
  qty: number;
  price: number;
  cost_snapshot: number;
}

export interface AdminSaleRecord {
  id: string;
  ts: number;
  cashier: string;
  shift_id: string;
  items: AdminSaleItemSnapshot[];
  total: number;
  cogs: number;
  pay_method: "Cash" | "QRIS" | "Debit";
  status: "Paid" | "Void";
}

export interface AdminShiftRecord {
  id: string;
  cashier: string;
  opened_at: number;
  closed_at: number | null;
  opening_cash: number;
  expected_cash: number;
  physical_cash: number | null;
}

export interface AdminWasteRecord {
  id: string;
  ts: number;
  reported_by: string;
  ingredient_id: string;
  qty: number;
  reason: string;
  status: "pending" | "approved" | "rejected";
}

export interface AdminRuntimeStore {
  seq: number;
  users: AdminUserRecord[];
  ingredients: AdminIngredientRecord[];
  products: AdminProductRecord[];
  sales: AdminSaleRecord[];
  shifts: AdminShiftRecord[];
  waste: AdminWasteRecord[];
}

const DAY = 86_400_000;

function pad(n: number, l = 2): string {
  return String(n).padStart(l, "0");
}

function isoDate(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function startOfDayMs(daysAgo = 0): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime() - daysAgo * DAY;
}

function createRng(seed: number): () => number {
  return function next() {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function effectiveProductPrice(p: Pick<AdminProductRecord, "price" | "is_promo" | "discount_percent">): number {
  if (!p.is_promo) return p.price;
  return Math.round((p.price * (1 - p.discount_percent / 100)) / 100) * 100;
}

export function computeRecipeCost(
  ingredients: AdminIngredientRecord[],
  recipe: ProductRecipeItem[],
): number {
  return Math.round(
    recipe.reduce((acc, item) => {
      const ing = ingredients.find((i) => i.id === item.ingredient_id);
      return acc + item.qty * (ing ? ing.cost_per_unit : 0);
    }, 0),
  );
}

function createSeedAdminStore(): AdminRuntimeStore {
  const r = createRng(20261208);
  const nowIso = new Date().toISOString();

  const users: AdminUserRecord[] = [
    {
      id: "u1",
      name: "Budi Hartono",
      email: "owner@kopikami.id",
      role: "owner",
      is_active: true,
      password_hash: hashSecret("admin123"),
      pin_hash: hashSecret("123456"),
      created_at: nowIso,
    },
    {
      id: "u2",
      name: "Tika Wulandari",
      email: "head@kopikami.id",
      role: "head_barista",
      is_active: true,
      password_hash: hashSecret("head123"),
      pin_hash: hashSecret("246810"),
      created_at: nowIso,
    },
    {
      id: "u3",
      name: "Dimas Saputra",
      email: "dimas@kopikami.id",
      role: "barista",
      is_active: true,
      password_hash: hashSecret("barista1"),
      pin_hash: hashSecret("135790"),
      created_at: nowIso,
    },
    {
      id: "u4",
      name: "Rina Kusuma",
      email: "rina@kopikami.id",
      role: "barista",
      is_active: true,
      password_hash: hashSecret("barista1"),
      pin_hash: hashSecret("112233"),
      created_at: nowIso,
    },
  ];

  const ingredients: AdminIngredientRecord[] = [
    { id: "i1", name: "Biji kopi", unit: "gram", cost_per_unit: 260, current_stock: 4200, min_stock: 1500, updated_at: nowIso },
    { id: "i2", name: "Susu UHT", unit: "ml", cost_per_unit: 18, current_stock: 9000, min_stock: 4000, updated_at: nowIso },
    { id: "i3", name: "Gula aren cair", unit: "ml", cost_per_unit: 25, current_stock: 2200, min_stock: 800, updated_at: nowIso },
    { id: "i4", name: "Bubuk matcha", unit: "gram", cost_per_unit: 600, current_stock: 120, min_stock: 150, updated_at: nowIso },
    { id: "i5", name: "Sirup cokelat", unit: "ml", cost_per_unit: 40, current_stock: 350, min_stock: 500, updated_at: nowIso },
    { id: "i6", name: "Croissant", unit: "pcs", cost_per_unit: 9000, current_stock: 18, min_stock: 6, updated_at: nowIso },
    { id: "i7", name: "Es batu", unit: "gram", cost_per_unit: 3, current_stock: 20000, min_stock: 5000, updated_at: nowIso },
    { id: "i8", name: "Gelas dan tutup", unit: "pcs", cost_per_unit: 900, current_stock: 320, min_stock: 100, updated_at: nowIso },
    { id: "i9", name: "Teh celup", unit: "pcs", cost_per_unit: 400, current_stock: 90, min_stock: 30, updated_at: nowIso },
    { id: "i10", name: "Lemon", unit: "pcs", cost_per_unit: 2500, current_stock: 20, min_stock: 8, updated_at: nowIso },
    { id: "i11", name: "Roti tawar", unit: "lembar", cost_per_unit: 1100, current_stock: 60, min_stock: 20, updated_at: nowIso },
  ];

  const rawProducts: Omit<AdminProductRecord, "cost_price" | "deleted_at">[] = [
    {
      id: "m1",
      name: "Kopi Susu Gula Aren",
      category: "Kopi",
      price: 18000,
      photo_url: "",
      is_best_seller: true,
      is_available: true,
      is_promo: false,
      discount_percent: 0,
      recipe: [
        { ingredient_id: "i1", qty: 18 },
        { ingredient_id: "i2", qty: 120 },
        { ingredient_id: "i3", qty: 20 },
        { ingredient_id: "i7", qty: 80 },
        { ingredient_id: "i8", qty: 1 },
      ],
    },
    {
      id: "m2",
      name: "Cappuccino",
      category: "Kopi",
      price: 20000,
      photo_url: "",
      is_best_seller: false,
      is_available: true,
      is_promo: true,
      discount_percent: 10,
      recipe: [
        { ingredient_id: "i1", qty: 18 },
        { ingredient_id: "i2", qty: 150 },
        { ingredient_id: "i8", qty: 1 },
      ],
    },
    {
      id: "m3",
      name: "Americano",
      category: "Kopi",
      price: 15000,
      photo_url: "",
      is_best_seller: false,
      is_available: true,
      is_promo: false,
      discount_percent: 0,
      recipe: [
        { ingredient_id: "i1", qty: 18 },
        { ingredient_id: "i7", qty: 100 },
        { ingredient_id: "i8", qty: 1 },
      ],
    },
    {
      id: "m4",
      name: "Matcha Latte",
      category: "Non-kopi",
      price: 22000,
      photo_url: "",
      is_best_seller: true,
      is_available: true,
      is_promo: false,
      discount_percent: 0,
      recipe: [
        { ingredient_id: "i4", qty: 5 },
        { ingredient_id: "i2", qty: 150 },
        { ingredient_id: "i3", qty: 10 },
        { ingredient_id: "i7", qty: 80 },
        { ingredient_id: "i8", qty: 1 },
      ],
    },
    {
      id: "m5",
      name: "Mocha Frappe",
      category: "Kopi",
      price: 26000,
      photo_url: "",
      is_best_seller: false,
      is_available: false,
      is_promo: false,
      discount_percent: 0,
      recipe: [
        { ingredient_id: "i1", qty: 18 },
        { ingredient_id: "i2", qty: 100 },
        { ingredient_id: "i5", qty: 30 },
        { ingredient_id: "i7", qty: 150 },
        { ingredient_id: "i8", qty: 1 },
      ],
    },
    {
      id: "m6",
      name: "Teh Lemon",
      category: "Non-kopi",
      price: 14000,
      photo_url: "",
      is_best_seller: false,
      is_available: true,
      is_promo: false,
      discount_percent: 0,
      recipe: [
        { ingredient_id: "i9", qty: 1 },
        { ingredient_id: "i10", qty: 0.25 },
        { ingredient_id: "i7", qty: 80 },
        { ingredient_id: "i8", qty: 1 },
      ],
    },
    {
      id: "m7",
      name: "Croissant Butter",
      category: "Makanan",
      price: 16000,
      photo_url: "",
      is_best_seller: false,
      is_available: true,
      is_promo: false,
      discount_percent: 0,
      recipe: [{ ingredient_id: "i6", qty: 1 }],
    },
    {
      id: "m8",
      name: "Roti Bakar Cokelat",
      category: "Makanan",
      price: 14000,
      photo_url: "",
      is_best_seller: false,
      is_available: true,
      is_promo: false,
      discount_percent: 0,
      recipe: [
        { ingredient_id: "i11", qty: 2 },
        { ingredient_id: "i5", qty: 20 },
      ],
    },
  ];

  const products: AdminProductRecord[] = rawProducts.map((p) => ({
    ...p,
    cost_price: computeRecipeCost(ingredients, p.recipe),
    deleted_at: null,
  }));

  const sales: AdminSaleRecord[] = [];
  const shifts: AdminShiftRecord[] = [];
  let seq = 0;

  const weights = [0.26, 0.13, 0.12, 0.1, 0.08, 0.07, 0.12, 0.06];
  const dowFactor = [1.25, 0.85, 0.85, 0.9, 0.95, 1.1, 1.3];
  const pickProduct = (): AdminProductRecord => {
    const x = r();
    let acc = 0;
    for (let i = 0; i < products.length; i++) {
      acc += weights[i] ?? 0.05;
      if (x < acc) return products[i]!;
    }
    return products[0]!;
  };

  const cashiers = [users[2]!, users[3]!];
  for (let off = 35; off >= 0; off--) {
    const d0 = startOfDayMs(off);
    const cs = cashiers[off % 2]!;
    const sid = `sh-${off}`;
    const sh: AdminShiftRecord = {
      id: sid,
      cashier: cs.name,
      opened_at: d0 + 7.9 * 3_600_000,
      closed_at: null,
      opening_cash: 300_000,
      expected_cash: 300_000,
      physical_cash: null,
    };

    const st = d0 + 8 * 3_600_000;
    const en = off === 0 ? Math.max(st + 60_000, Date.now()) : d0 + 22 * 3_600_000;
    const span = Math.max(en - st, 0);
    let n = Math.round(24 * (dowFactor[new Date(d0).getDay()] ?? 1) * (0.85 + r() * 0.3));
    if (off === 0) {
      n = Math.max(4, Math.round(n * Math.min(1, span / (14 * 3_600_000))));
    }

    const tss: number[] = [];
    for (let i = 0; i < n; i++) tss.push(st + r() * span);
    tss.sort((a, b) => a - b);

    for (const ts of tss) {
      const items: AdminSaleItemSnapshot[] = [];
      const count = 1 + Math.floor(r() * 3);
      for (let i = 0; i < count; i++) {
        const p = pickProduct();
        const qty = 1 + (r() < 0.25 ? 1 : 0);
        const existing = items.find((x) => x.product_id === p.id);
        if (existing) {
          existing.qty += qty;
        } else {
          items.push({
            product_id: p.id,
            name: p.name,
            qty,
            price: effectiveProductPrice(p),
            cost_snapshot: p.cost_price,
          });
        }
      }
      const total = items.reduce((s, i) => s + i.price * i.qty, 0);
      const cogs = items.reduce((s, i) => s + i.cost_snapshot * i.qty, 0);
      const dd = new Date(ts);
      seq++;
      sales.push({
        id: `INV-${isoDate(dd).replace(/-/g, "")}-${pad(seq, 4)}`,
        ts,
        cashier: cs.name,
        shift_id: sid,
        items,
        total,
        cogs,
        pay_method: r() < 0.6 ? "QRIS" : "Cash",
        status: r() < 0.02 ? "Void" : "Paid",
      });
    }

    const cashTotal = sales
      .filter((s) => s.shift_id === sid && s.pay_method === "Cash" && s.status === "Paid")
      .reduce((acc, s) => acc + s.total, 0);
    sh.expected_cash = sh.opening_cash + cashTotal;

    if (off > 0) {
      sh.closed_at = d0 + 22 * 3_600_000;
      const diffs = [-5000, -2000, 1000, -10000, 3000];
      const df = r() < 0.3 ? diffs[Math.floor(r() * diffs.length)]! : 0;
      sh.physical_cash = sh.expected_cash + df;
    }

    shifts.push(sh);
  }

  const waste: AdminWasteRecord[] = [
    {
      id: "w1",
      ts: Date.now() - 3 * 3_600_000,
      reported_by: "Dimas Saputra",
      ingredient_id: "i2",
      qty: 500,
      reason: "Kadaluarsa, kemasan menggembung",
      status: "pending",
    },
    {
      id: "w2",
      ts: Date.now() - 5 * 3_600_000,
      reported_by: "Rina Kusuma",
      ingredient_id: "i4",
      qty: 10,
      reason: "Tumpah saat menakar",
      status: "pending",
    },
    {
      id: "w3",
      ts: startOfDayMs(1) + 15 * 3_600_000,
      reported_by: "Budi Hartono",
      ingredient_id: "i6",
      qty: 2,
      reason: "Basi",
      status: "approved",
    },
  ];

  return { seq, users, ingredients, products, sales, shifts, waste };
}

const globalForAdminStore = globalThis as unknown as {
  __kopiKamiAdminStore?: AdminRuntimeStore;
};

export function getAdminStore(): AdminRuntimeStore {
  if (!globalForAdminStore.__kopiKamiAdminStore) {
    globalForAdminStore.__kopiKamiAdminStore = createSeedAdminStore();
  }
  return globalForAdminStore.__kopiKamiAdminStore;
}

export function resetAdminStoreForTest(): void {
  globalForAdminStore.__kopiKamiAdminStore = createSeedAdminStore();
}

export function toPublicUser(u: AdminUserRecord): AdminUserPublic {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    is_active: u.is_active,
    created_at: u.created_at,
  };
}
