import { hashSecret, type AdminRole } from "@/lib/adminAuth";
import {
  effectiveProductPrice,
  getSharedStore,
  type IngredientRecord,
  type ProductRecipeItem,
  type UnifiedProductRecord,
} from "@/services/posStore";

export type { ProductRecipeItem };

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

export type AdminProductRecord = Pick<
  UnifiedProductRecord,
  | "id"
  | "name"
  | "category"
  | "price"
  | "photo_url"
  | "is_best_seller"
  | "is_available"
  | "is_promo"
  | "discount_percent"
  | "recipe"
  | "cost_price"
  | "deleted_at"
>;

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

export function toAdminIngredient(ing: IngredientRecord): AdminIngredientRecord {
  return {
    id: ing.id,
    name: ing.name,
    unit: ing.unit,
    cost_per_unit: ing.cost_per_unit,
    current_stock: ing.quantity,
    min_stock: ing.low_threshold,
    updated_at: ing.updated_at,
  };
}

export function toAdminProduct(p: UnifiedProductRecord): AdminProductRecord {
  return {
    id: p.id,
    name: p.name,
    category: p.category,
    price: p.price,
    photo_url: p.photo_url,
    is_best_seller: p.is_best_seller,
    is_available: p.is_available,
    is_promo: p.is_promo,
    discount_percent: p.discount_percent,
    recipe: p.recipe,
    cost_price: p.cost_price,
    deleted_at: p.deleted_at,
  };
}

function createSeedAdminStore(): AdminRuntimeStore {
  const r = createRng(20261208);
  const nowIso = new Date().toISOString();
  const shared = getSharedStore();
  const products = shared.products;
  const ingredients = shared.ingredients;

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

  const sales: AdminSaleRecord[] = [];
  const shifts: AdminShiftRecord[] = [];
  let seq = 0;

  const weights = [0.26, 0.13, 0.12, 0.1, 0.08, 0.07, 0.12, 0.06];
  const dowFactor = [1.25, 0.85, 0.85, 0.9, 0.95, 1.1, 1.3];
  const pickProduct = (): UnifiedProductRecord => {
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

  const susuId = ingredients.find((i) => i.key === "su")?.id ?? ingredients[0]!.id;
  const matchaId = ingredients.find((i) => i.key === "ma")?.id ?? ingredients[0]!.id;
  const croissantId = ingredients.find((i) => i.key === "cr")?.id ?? ingredients[0]!.id;

  const waste: AdminWasteRecord[] = [
    {
      id: "w1",
      ts: Date.now() - 3 * 3_600_000,
      reported_by: "Dimas Saputra",
      ingredient_id: susuId,
      qty: 500,
      reason: "Kadaluarsa, kemasan menggembung",
      status: "pending",
    },
    {
      id: "w2",
      ts: Date.now() - 5 * 3_600_000,
      reported_by: "Rina Kusuma",
      ingredient_id: matchaId,
      qty: 10,
      reason: "Tumpah saat menakar",
      status: "pending",
    },
    {
      id: "w3",
      ts: startOfDayMs(1) + 15 * 3_600_000,
      reported_by: "Budi Hartono",
      ingredient_id: croissantId,
      qty: 2,
      reason: "Basi",
      status: "approved",
    },
  ];

  return { seq, users, sales, shifts, waste };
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
