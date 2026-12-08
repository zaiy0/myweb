# Admin / Back-Office — Spesifikasi untuk Backend

Referensi UI: `Kopi Sela ERP – Admin.html` (prototipe). Pengguna: Owner dan Manager (Head Barista).

## Halaman (5 menu)

| Route | Isi |
|---|---|
| `/admin/dashboard` | 4 KPI (omzet, laba bersih = omzet − HPP, jumlah transaksi, menu terlaris), peringatan stok (`current_stock <= min_stock`), grafik batang 7 hari |
| `/admin/products` | Tabel menu + form tambah/edit (foto, `is_best_seller`, `is_available`, `is_promo` + `discount_percent`, resep → `cost_price`) |
| `/admin/inventory` | Tabel bahan baku, restock, catat waste (alasan wajib), persetujuan waste |
| `/admin/reports` | Filter tanggal, audit shift blind close, riwayat transaksi, export CSV |
| `/admin/users` | Tabel staf, form staf (password + PIN 6 digit). Hanya Owner |

## Endpoint

Semua di bawah `/api/admin/*` wajib memeriksa sesi dan role di **server** (role `owner` / `head_barista`; `/users` hanya `owner`).

| Method | Path | Fungsi |
|---|---|---|
| GET | `/api/admin/dashboard` | Omzet hari ini, laba bersih, jumlah transaksi, menu terlaris, bahan stok menipis, penjualan 7 hari |
| GET / POST / PUT / DELETE | `/api/admin/products` | CRUD menu beserta resep. DELETE = soft delete |
| GET / POST | `/api/admin/ingredients` | Daftar bahan baku dan tambah bahan baru |
| POST | `/api/admin/ingredients/adjust` | Ubah stok manual: `{ingredient_id, qty, type: "restock"\|"waste", reason, total_price?}` |
| GET | `/api/admin/reports/sales?from=&to=` | Laporan penjualan per rentang tanggal |
| GET | `/api/admin/reports/shifts?from=&to=` | Uang sistem vs uang fisik per shift |
| GET / POST / PUT | `/api/admin/users` | Akun, role, status aktif, reset password dan PIN |

Catatan: persetujuan/penolakan waste dari kasir butuh endpoint tambahan, mis. `PUT /api/admin/ingredients/adjust/:id` dengan `{status: "approved"|"rejected"}`.

## Model data inti

- `ingredients(id, name, unit, cost_per_unit, current_stock, min_stock)`
- `products(id, name, category, price, photo_url, is_best_seller, is_available, is_promo, discount_percent, cost_price, deleted_at)`
- `product_recipes(product_id, ingredient_id, qty)`
- `sales(id, ts, cashier_id, shift_id, pay_method, status[paid|void], total, cogs)` dan `sale_items(sale_id, product_id, name, qty, price, cost_snapshot)`
- `shifts(id, cashier_id, opened_at, closed_at, opening_cash, expected_cash, physical_cash)`
- `waste_logs(id, ingredient_id, qty, reason, reported_by, status[pending|approved|rejected])`
- `users(id, name, email, role[owner|head_barista|barista], is_active, password_hash, pin_hash)`

## Aturan wajib

1. **Jangan pernah hapus data transaksi.** Menu yang dihapus Owner memakai soft delete (`deleted_at`); `sale_items` menyimpan snapshot nama, harga, dan HPP sehingga laporan lama tidak berubah.
2. **Hitung ulang HPP otomatis.** Setiap kali `cost_per_unit` bahan berubah (edit bahan atau restock dengan harga baru), hitung ulang `cost_price` semua menu yang resepnya memakai bahan itu, dalam satu transaksi database.
3. **Responsif.** Tabel dibungkus `overflow-x: auto` agar bisa digeser di ponsel.

Tambahan keamanan: hash password dan PIN (bcrypt/argon2); validasi PIN tepat 6 digit; potong stok dan simpan snapshot HPP di transaksi yang sama dengan penyimpanan nota.
