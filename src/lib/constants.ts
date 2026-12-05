export const STORE_INFO = {
  name: "Kopi Kami",
  address: "Jl. Contoh No. 1, Jakarta",
  hoursLabel: "Setiap hari, 08.00–21.00",
  whatsapp: "0812-0000-0000",
} as const;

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
