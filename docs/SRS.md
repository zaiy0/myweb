# Dokumen SRS Ringkas — Kopi Kami

> Disusun mengikuti panduan `arsitektur.md` (Langkah 1–6) dan telah disetujui.

## 1. Pendahuluan
**Kopi Kami** adalah aplikasi web pemesanan kopi, POS kasir/barista, dan panel admin untuk satu kedai kopi dengan layanan ambil di tempat.

## 2. Tujuan
- Merapikan seluruh kode aplikasi **Kopi Kami** (pembeli, POS, admin, dan API) agar terstruktur, konsisten, aman, dan mudah dirawat.
- Memisahkan lapisan tampilan (`src/components/`) dan backend (`src/server/` + `/api/*`) secara rapi dalam satu proyek Next.js (ADR-003) sehingga API siap dipakai ulang jika aplikasi mobile dibuat di masa depan.

## 3. Ruang Lingkup
| Masuk ruang lingkup | Tidak masuk ruang lingkup (saat ini) |
|---|---|
| Perapian seluruh kode: web pembeli (`/`), POS & barista (`/pos`, `/barista`), admin (`/admin`), API (`/api/auth/*`, `/api/v1/*`, `/api/admin/*`) | Fitur bisnis baru di luar F-01–F-26 |
| Pemindahan data admin dari memori ke PostgreSQL | Metode pembayaran Debit |
| Penghapusan status pesanan `ready` (`/ready` diganti `/complete`) | Multi-cabang dan layanan antar |
| Pencegahan pesanan ganda di pembeli & kasir | Aplikasi mobile native (baru disiapkan lewat API) |

## 4. Aktor & Hak Akses
| Aktor | Bisa melakukan | Tidak boleh |
|---|---|---|
| Pembeli | Lihat menu, pesan, pakai promo, lihat pesanan sendiri | Masuk POS atau admin |
| Kasir | Buka & tutup shift (*blind close*), buat pesanan walk-in, konfirmasi bayar tunai, batalkan pesanan, atur sold-out | Melihat `expected_cash` / `cash_diff`, mengelola pengguna |
| Barista | Mulai proses, selesaikan pesanan, catat waste, tandai bahan habis | Melihat nominal uang, membuka shift, masuk login admin |
| Head barista | Hak barista + kelola stok bahan & menyetujui/menolak waste | Mengelola pengguna |
| Owner | Dashboard, produk, inventori, laporan penjualan/shift, persetujuan waste, kelola pengguna | Menurunkan role akun sendiri |

## 5. Alur Status Pesanan
```mermaid
flowchart LR
  A["pending_payment"] -->|"konfirmasi bayar"| B["paid"]
  A -->|"batal"| X["cancelled"]
  B -->|"batal"| X
  B -->|"barista mulai"| C["preparing"]
  C -->|"barista selesai"| D["completed"]
```

## 6. Kebutuhan Fungsional (F-01 s.d. F-26)
- **Autentikasi (F-01–F-04):** Login Google OAuth, login demo (khusus lokal, diblokir 403 di production), login admin (barista ditolak), logout & profil `/me`.
- **Pembeli (F-05–F-08):** Daftar menu & varian, keranjang & checkout, validasi promo, riwayat & detail pesanan.
- **POS & Kasir (F-09–F-13):** Pesanan walk-in, konfirmasi bayar tunai, batalkan pesanan, buka shift, tutup shift (*blind close*).
- **Barista & Stok (F-14–F-18):** Antrian pesanan (tanpa nominal), mulai & selesaikan pesanan, daftar & penyesuaian stok, tandai bahan habis, catat waste.
- **Admin (F-19–F-24):** Dashboard, kelola produk, kelola inventori, setujui/tolak waste, laporan penjualan & shift, kelola pengguna.
- **Sistem (F-25–F-26):** Rate limit, format respons/error seragam, kontrak OpenAPI & tipe otomatis.

## 7. Kebutuhan Non-Fungsional
- **Keamanan:** Cek role di server; barista tidak menerima nominal uang; kasir tidak menerima `expected_cash`/`cash_diff`; login demo mati di production (403); rate limit login admin (429); validasi Zod & pesan error tidak membocorkan detail internal.
- **Integritas Data:** Transisi status ketat; data admin permanen di PostgreSQL; stok bahan `>= 0` (tidak minus); **pencegahan pesanan ganda** (disable tombol UI + header `Idempotency-Key` + unique constraint database) berlaku untuk **pembeli dan kasir**.
- **Pemeliharaan & Kesiapan Mobile:** Pemisahan tegas `src/components/` (per area) dan `src/server/` (backend), format respons seragam, OpenAPI sinkron, automated test untuk fitur kritis.

## 8. Aturan Bisnis
1. Kasir wajib memiliki shift aktif sebelum memproses transaksi.
2. Konfirmasi bayar hanya boleh dari `pending_payment` → `paid`.
3. Pembatalan hanya boleh dari `pending_payment` atau `paid` → `cancelled`.
4. Mulai proses hanya dari `paid` → `preparing`; selesai hanya dari `preparing` → `completed`.
5. Menu sold-out otomatis ditolak saat pemesanan.
6. Barista tidak boleh melihat nominal uang.
7. Laporan waste hanya diproses (disetujui/ditolak) sekali.
8. Email setiap pengguna unik.
9. Stok bahan berkurang saat pesanan diproses, kembali jika pesanan `paid` dibatalkan, dan tidak boleh minus (`>= 0`).

## 9. Kriteria Penerimaan
1. Request pesanan ganda (pembeli maupun walk-in kasir) dengan `Idempotency-Key` sama hanya menghasilkan 1 pesanan.
2. Data admin (pengguna, shift, waste, laporan) tersimpan di PostgreSQL dan bertahan setelah server restart.
3. Endpoint menolak role yang tidak berwenang (401/403) dan menyembunyikan data sensitif sesuai role.
4. Transisi status tidak valid dan stok minus ditolak server.
5. Tidak ada lagi referensi "Kopi Sela" atau status `ready` di alur aktif; `npm test`, `npm run lint`, dan `npm run build` lulus.
