import type { ApiSchemas } from "@/types/api";

export type ArtworkKind = "hot" | "iced" | "frap" | "cro" | "toast";

export interface ProductVisual {
  hue: number;
  kind: ArtworkKind;
  colorA: string;
  colorB: string;
  hasLemon?: boolean;
  isFeatured?: boolean;
}

/** Metadata visual per nama produk agar kartu menu & ilustrasi SVG sesuai desain Kopi Kami. */
export const PRODUCT_VISUALS: Record<string, ProductVisual> = {
  "Kopi Susu Gula Aren": {
    hue: 28,
    kind: "iced",
    colorA: "#8a5a35",
    colorB: "#f0dcc0",
    isFeatured: true,
  },
  Americano: { hue: 30, kind: "hot", colorA: "#4a2a18", colorB: "#a8794c" },
  Cappuccino: {
    hue: 22,
    kind: "hot",
    colorA: "#9a6a40",
    colorB: "#f3e2c8",
    isFeatured: true,
  },
  "Mocha Frappe": { hue: 16, kind: "frap", colorA: "#6b4028", colorB: "#e9cfa8" },
  "Matcha Latte": {
    hue: 110,
    kind: "hot",
    colorA: "#6f9a52",
    colorB: "#cfe3b4",
    isFeatured: true,
  },
  "Teh Lemon": {
    hue: 40,
    kind: "iced",
    colorA: "#c98a2c",
    colorB: "#e7b85a",
    hasLemon: true,
  },
  "Croissant Butter": {
    hue: 32,
    kind: "cro",
    colorA: "#d9954a",
    colorB: "#a8672a",
    isFeatured: true,
  },
  "Roti Bakar Cokelat": {
    hue: 20,
    kind: "toast",
    colorA: "#d9a35f",
    colorB: "#4a2a1a",
  },
};

export function getProductVisual(name: string): ProductVisual {
  return (
    PRODUCT_VISUALS[name] ?? {
      hue: 28,
      kind: "hot",
      colorA: "#8a5a35",
      colorB: "#f0dcc0",
    }
  );
}

/** Deterministic UUIDs agar seed DB & fallback lokal identik. */
export const IDS = {
  catKopi: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0011",
  catNonKopi: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0012",
  catSnack: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0013",

  grpSuhu: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0201",
  grpGula: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0202",
  grpTop: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0203",

  optPanas: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0101",
  optDingin: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0102",
  optNormal: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0103",
  optLess: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0104",
  optNoSugar: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0105",
  optExtraShot: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0106",
  optBoba: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0107",

  p1: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0001",
  p2: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0002",
  p3: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0003",
  p4: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0004",
  p5: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0005",
  p6: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0006",
  p7: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0007",
  p8: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0008",
} as const;

export const SEED_MENU: ApiSchemas["MenuResponse"] = {
  categories: [
    { id: IDS.catKopi, name: "Kopi", sort_order: 1 },
    { id: IDS.catNonKopi, name: "Non-kopi", sort_order: 2 },
    { id: IDS.catSnack, name: "Snack", sort_order: 3 },
  ],
  option_groups: [
    {
      id: IDS.grpSuhu,
      name: "Suhu",
      type: "single",
      is_required: true,
      items: [
        { id: IDS.optPanas, label: "Panas", price_delta: 0, is_default: true },
        { id: IDS.optDingin, label: "Dingin", price_delta: 2000, is_default: false },
      ],
    },
    {
      id: IDS.grpGula,
      name: "Level gula",
      type: "single",
      is_required: true,
      items: [
        { id: IDS.optNormal, label: "Normal", price_delta: 0, is_default: true },
        { id: IDS.optLess, label: "Less sugar", price_delta: 0, is_default: false },
        { id: IDS.optNoSugar, label: "No sugar", price_delta: 0, is_default: false },
      ],
    },
    {
      id: IDS.grpTop,
      name: "Topping",
      type: "multi",
      is_required: false,
      items: [
        { id: IDS.optExtraShot, label: "Extra shot", price_delta: 5000, is_default: false },
        { id: IDS.optBoba, label: "Boba", price_delta: 4000, is_default: false },
      ],
    },
  ],
  products: [
    {
      id: IDS.p1,
      category_id: IDS.catKopi,
      name: "Kopi Susu Gula Aren",
      description: "Espresso, susu segar, gula aren",
      base_price: 18000,
      image_url: null,
      available: true,
      option_group_ids: [IDS.grpSuhu, IDS.grpGula, IDS.grpTop],
    },
    {
      id: IDS.p2,
      category_id: IDS.catKopi,
      name: "Americano",
      description: "Espresso dan air, bersih dan tegas",
      base_price: 15000,
      image_url: null,
      available: true,
      option_group_ids: [IDS.grpSuhu, IDS.grpGula, IDS.grpTop],
    },
    {
      id: IDS.p3,
      category_id: IDS.catKopi,
      name: "Cappuccino",
      description: "Espresso dengan foam susu tebal",
      base_price: 20000,
      image_url: null,
      available: true,
      option_group_ids: [IDS.grpSuhu, IDS.grpGula, IDS.grpTop],
    },
    {
      id: IDS.p4,
      category_id: IDS.catKopi,
      name: "Mocha Frappe",
      description: "Selalu dingin, cokelat dan kopi",
      base_price: 26000,
      image_url: null,
      available: true,
      option_group_ids: [IDS.grpGula, IDS.grpTop],
    },
    {
      id: IDS.p5,
      category_id: IDS.catNonKopi,
      name: "Matcha Latte",
      description: "Matcha murni dengan susu",
      base_price: 22000,
      image_url: null,
      available: true,
      option_group_ids: [IDS.grpSuhu, IDS.grpGula, IDS.grpTop],
    },
    {
      id: IDS.p6,
      category_id: IDS.catNonKopi,
      name: "Teh Lemon",
      description: "Teh hitam, lemon segar",
      base_price: 14000,
      image_url: null,
      available: true,
      option_group_ids: [IDS.grpSuhu, IDS.grpGula],
    },
    {
      id: IDS.p7,
      category_id: IDS.catSnack,
      name: "Croissant Butter",
      description: "Renyah, dipanggang pagi ini",
      base_price: 16000,
      image_url: null,
      available: true,
      option_group_ids: [],
    },
    {
      id: IDS.p8,
      category_id: IDS.catSnack,
      name: "Roti Bakar Cokelat",
      description: "Cokelat leleh, tebal",
      base_price: 14000,
      image_url: null,
      available: true,
      option_group_ids: [],
    },
  ],
};

export const PROMO_CARDS = [
  {
    title: "Diskon 10%",
    desc: "Untuk pesananmu hari ini. Pakai kode di keranjang.",
    code: "SELA10",
  },
  {
    title: "Paket hemat",
    desc: "Kopi dan croissant, lebih murah dari beli satuan.",
    code: "",
  },
  {
    title: "Promo sela kelas",
    desc: "Penawaran khusus di jam senggang siang hari.",
    code: "",
  },
] as const;
