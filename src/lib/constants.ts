import type { OrderStatus } from "@/types";

export const STORE_INFO = {
  name: "Kopi Kami",
  address: "Jl. Contoh No. 1, Jakarta",
  hoursLabel: "Setiap hari, 08.00–21.00",
  whatsapp: "0812-0000-0000",
} as const;

/** Jam buka dalam menit sejak 00:00. */
export const OPENING_MINUTES = 8 * 60;
export const CLOSING_MINUTES = 21 * 60;

export const MAX_ITEM_QUANTITY = 20;

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Menunggu pembayaran",
  PAID: "Sudah dibayar",
  PREPARING: "Sedang disiapkan",
  READY: "Siap diambil",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

/** Urutan status yang bisa dimajukan barista. */
export const NEXT_ORDER_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  PENDING_PAYMENT: "PAID",
  PAID: "PREPARING",
  PREPARING: "READY",
  READY: "COMPLETED",
};

export const NEXT_ACTION_LABEL: Partial<Record<OrderStatus, string>> = {
  PENDING_PAYMENT: "Konfirmasi bayar",
  PAID: "Mulai siapkan",
  PREPARING: "Tandai siap",
  READY: "Selesaikan",
};

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  "PENDING_PAYMENT",
  "PAID",
  "PREPARING",
  "READY",
];

export const FAQ_ITEMS = [
  {
    question: "Bagaimana cara membayar?",
    answer:
      "Pembayaran lewat QRIS atau e-wallet setelah kamu mengisi data pesanan.",
  },
  {
    question: "Bisakah pesanan diubah?",
    answer:
      "Barista mulai menyiapkan setelah pembayaran terkonfirmasi, jadi pesanan tidak bisa diubah sesudahnya.",
  },
  {
    question: "Boleh makan di tempat?",
    answer: "Boleh. Pilih makan di tempat saat checkout dan isi nomor mejamu.",
  },
  {
    question: "Bagaimana jika menu habis?",
    answer:
      "Menu yang habis tidak bisa dipesan dan akan ditandai di daftar menu.",
  },
] as const;

export const BENEFITS = [
  { title: "Pesan online", text: "Lihat menu dan pesan dari ponsel.", icon: "📱" },
  { title: "Tanpa antre", text: "Ambil saat statusnya siap.", icon: "⏱️" },
  { title: "Sesuai seleramu", text: "Atur suhu, gula, dan topping.", icon: "🎛️" },
  { title: "Bayar QRIS", text: "Cepat lewat e-wallet favoritmu.", icon: "💳" },
] as const;
