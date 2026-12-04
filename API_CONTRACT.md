# Panduan Kontrak API – Kopi Kami

> **Single Source of Truth:** [kopi-sela-openapi.yaml](./kopi-sela-openapi.yaml)
> **Tipe TypeScript (otomatis):** [src/types/openapi.generated.ts](./src/types/openapi.generated.ts) & [src/types/api.ts](./src/types/api.ts)

Dokumen ini menjadi panduan kerja bersama sebelum dan selama proses koding untuk seluruh modul (**Web Pembeli**, **POS Kasir/Barista**, dan **ERP Admin**). **Tidak boleh ada endpoint, field, enum, atau format error yang menyimpang dari OpenAPI spec.**

---

## 1. Alur Kerja Contract-First (Wajib)

1. **Ubah spec lebih dulu** di [kopi-sela-openapi.yaml](./kopi-sela-openapi.yaml) bila ada perubahan kontrak.
2. **Generate ulang tipe TypeScript:**
   ```bash
   npm run api:types
   ```
3. **Implementasi backend & frontend** memakai tipe dari `src/types/api.ts` / `src/types/openapi.generated.ts`.
4. **Jangan mengedit** `src/types/openapi.generated.ts` secara manual.
5. **Mock server (opsional untuk kerja paralel FE/BE):**
   Spec menyediakan server lokal `http://localhost:4010/api/v1` (Prism):
   ```bash
   npx @stoplight/prism-cli mock kopi-sela-openapi.yaml -p 4010
   ```

---

## 2. Konvensi Global

| Aturan | Ketentuan |
|---|---|
| **Base Path** | `/api/v1` |
| **Format Field JSON** | `snake_case` (contoh: `order_no`, `customer_phone`, `base_price`, `option_item_ids`) |
| **Uang (`Money`)** | Bilangan bulat Rupiah (`integer >= 0`, tanpa desimal). **Selalu dihitung di server.** |
| **Waktu** | ISO 8601 UTC (`date-time`). Konversi ke WIB dilakukan di klien. |
| **Identifier** | **UUID** untuk semua entity (`id`), kecuali `order_no` (`KP-YYMMDD-0001`) dan `period` (`YYYY-MM`). |
| **Idempotency** | Endpoint pembuatan/pembayaran mendukung header `Idempotency-Key` (maks. 80 karakter). |
| **Format Error** | Selalu mengembalikan `{ error: { code, message, details?, request_id? } }` dengan `code` dari enum `ErrorCode`. |
| **Status Fitur** | Operasi bertanda `x-status: planned` berarti kontraknya sudah disepakati tetapi UI/fiturnya belum prioritas di tahap awal. |

---

## 3. Ruang Lingkup Modul (`x-apps`)

| Modul | Aplikasi | Ringkasan Endpoint (`/api/v1/...`) |
|---|---|---|
| **Web Pembeli** | `web` | `GET /menu`, `POST /promos/validate`, `POST /orders`, `GET /orders/{order_no}`, `GET /orders/{order_no}/events` (SSE), `POST /orders/{order_no}/payments`, `POST /webhooks/payment` |
| **POS Kasir & Barista** | `pos` | `POST /auth/login`, `POST /auth/logout`, `GET /me`, `GET/POST /staff/orders`, `GET /staff/orders/{id}`, `POST .../payment/confirm-cash`, `POST .../cancel`, `POST .../start`, `POST .../ready`, `POST .../complete`, `GET .../receipt`, `GET /staff/events` (SSE), `GET/POST /stock/ingredients`, `POST .../adjustments`, `POST .../mark-empty`, `GET /stock/movements`, `GET /stock/menu-availability` |
| **ERP Admin & Karyawan** | `erp` | Katalog (`PATCH /admin/products/{id}`, `PUT /admin/products/{id}/recipe`), SDM (`/hr/employees*`), Absensi & Pengajuan (`/attendance*`, `/requests*`), Payroll (`/payroll*`), Laporan (`/reports/dashboard`, `/reports/sales`, `/reports/expenses`, `POST /expenses`), RBAC (`/rbac/*`, `PUT /hr/employees/{id}/role`) |

---

## 4. Aturan Keamanan & Bisnis yang Tidak Boleh Dilanggar

1. **Autentikasi Pembeli (tanpa login):**
   - `GET /api/v1/orders/{order_no}` wajib menerima `phone` (query) **atau** header `X-Tracking-Token`.
   - `GET /api/v1/orders/{order_no}/events` wajib query `token`.
   - `POST /api/v1/orders/{order_no}/payments` wajib header `X-Tracking-Token`.
2. **Autentikasi & RBAC Staf (`Authorization: Bearer <JWT>`):**
   - Satu identitas: `employees.id === staff_users.id`.
   - Pembatasan izin (`x-permission`) dan pemfilteran field **wajib dijaga di server**.
   - **Aturan keras Barista:** hanya boleh melihat status `paid`, `preparing`, `ready`, `completed`. Tidak boleh menerima pesanan `pending_payment`, dan tidak boleh menerima field uang (`subtotal`, `discount`, `total`, `payment`, `unit_price`, `line_total`), `customer_phone`, maupun `cancel`.
3. **Mesin Status Pesanan:**
   ```
   pending_payment --(webhook QRIS / confirm-cash)--> paid
   paid            --(barista: start, potong stok)--> preparing
   preparing       --(barista: ready)---------------> ready
   ready           --(kasir: complete)--------------> completed
   pending_payment, paid --(kasir: cancel + alasan)-> cancelled
   ```
   Transisi di luar jalur ini wajib ditolak dengan `409` (`code: invalid_status_transition`).
4. **Stok Atomik:**
   - Aksi `start` mengurangi stok bahan secara atomik berdasarkan resep.
   - Jika bahan kurang, tolak dengan `409` (`code: insufficient_stock`) + daftar bahan di `details`.
   - Ketersediaan menu (`available` di `GET /menu`) dihitung dari stok bahan & resep.

---

## 5. Gap Analysis: Kode Prototipe Saat Ini vs Kontrak OpenAPI

Sebelum menambah fitur baru, perhatikan perbedaan antara implementasi awal di repo ini dengan kontrak [kopi-sela-openapi.yaml](./kopi-sela-openapi.yaml) yang perlu diselaraskan:

| Aspek | Kode Saat Ini | Kontrak OpenAPI (Target) |
|---|---|---|
| **Base path** | `/api/quote`, `/api/orders` | `/api/v1/menu`, `/api/v1/promos/validate`, `/api/v1/orders`, dll. |
| **ID & Nomor Pesanan** | `SERIAL` integer & `KS-XXXX` | `UUID` & `KP-YYMMDD-0001` |
| **Enum & Field JSON** | `UPPER_CASE` (`CASHIER`, `PAID`) & `camelCase` | `snake_case` (`cash`, `paid`, `customer_phone`, `table_no`) |
| **Struktur Opsi Menu** | Tabel datar `options` (`TEMPERATURE/SUGAR/TOPPING`) | `OptionGroup` (`single`/`multi`, `is_required`) + `OptionItem` (`price_delta`) |
| **Format Error** | `{ error: string }` | `{ error: { code, message, details?, request_id? } }` |
| **Pelacakan Pembeli** | `GET /api/orders?codes=...` tanpa token | `GET /api/v1/orders/{order_no}` dengan `X-Tracking-Token` atau `phone` + SSE `/events` |
| **Auth & Barista** | Cookie PIN tunggal (`BARISTA_PIN`), Server Actions | JWT (`POST /api/v1/auth/login`), RBAC per izin, barista tanpa field uang & tanpa `pending_payment` |
| **Stok, POS, ERP** | Flag `is_available` manual saja | Modul Stok + Resep, POS Kasir/Barista penuh, dan ERP (SDM, Absensi, Payroll, Laporan, RBAC) |

---

## 6. Urutan Refaktor & Implementasi yang Disarankan

1. **Fase A – Fondasi Kontrak & DB:** migrasi skema DB ke UUID + tabel penuh sesuai spec (`categories`, `products`, `option_groups`, `option_items`, `ingredients`, `recipes`, `orders`, `order_items`, `payments`, `idempotency_keys`, `employees`, `roles/permissions`), helper `ApiError` & `Idempotency-Key`.
2. **Fase B – Modul Web Pembeli (`/api/v1/menu`, `/promos/validate`, `/orders*`, `/webhooks/payment`):** selaraskan frontend web pembeli ke kontrak `/api/v1` + `tracking_token` + SSE.
3. **Fase C – Modul Auth, POS & Stok:** JWT login + `/me`, papan kasir & barista (dengan pemfilteran field barista di server), pengurangan stok atomik & riwayat stok.
4. **Fase D – Modul ERP:** SDM, Absensi & Pengajuan, Payroll, Laporan (Dashboard/Sales/Expenses), dan RBAC.
