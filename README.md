# Kopi Kami

Aplikasi web pemesanan kopi, **POS Kasir & Barista**, serta **Back-Office Admin** untuk satu kedai kopi dengan layanan ambil di tempat (*pickup*) dan makan di tempat (*dine-in*). Dibangun menggunakan **Next.js 15 (App Router)**, **React 19**, **Tailwind CSS 4**, **PostgreSQL**, **Drizzle ORM**, **Zod**, dan **Bun**.

---

## Daftar Isi

1. [Tentang Aplikasi](#1-tentang-aplikasi)
2. [Arsitektur, Struktur Folder & Penamaan File](#2-arsitektur-struktur-folder--penamaan-file)
3. [Daftar API yang Tersedia](#3-daftar-api-yang-tersedia)
   - [A. Sistem & Autentikasi](#a-sistem--autentikasi)
   - [B. Web Pembeli (`/api/v1/*`)](#b-web-pembeli-apiv1)
   - [C. Web POS Kasir & Barista (`/api/v1/staff/*`, `/api/v1/stock/*`)](#c-web-pos-kasir--barista-apiv1staff-apiv1stock)
   - [D. Web Admin (`/api/admin/*`)](#d-web-admin-apiadmin--khusus-owner--head-barista)
4. [Skema Database PostgreSQL](#4-skema-database-postgresql)
5. [Technology Stack & Library](#5-technology-stack--library)
6. [Cara Setup Project](#6-cara-setup-project)
7. [Cara Menjalankan Aplikasi](#7-cara-menjalankan-aplikasi)
8. [Cara Test & Verifikasi Aplikasi](#8-cara-test--verifikasi-aplikasi)
9. [Saran Optimasi, Perbaikan & Minimalisir Bug/Kerentanan (Patch Berikutnya)](#9-saran-optimasi-perbaikan--minimalisir-bugkerentanan-patch-berikutnya)

---

## 1. Tentang Aplikasi

**Kopi Kami** terdiri dari tiga area utama dalam satu aplikasi web responsif (siap diintegrasikan dengan aplikasi mobile di masa depan melalui REST API `/api/v1/*`):

| Area | URL | Pengguna | Fitur Utama |
|---|---|---|---|
| **Web Pembeli** | `/` | Pembeli (publik, tanpa login) | Katalog menu & varian, pencarian, kode promo, keranjang dengan animasi *fly-to-cart* (desktop & mobile), checkout dengan pencegahan pesanan ganda, dan pelacakan status pesanan real-time. |
| **Web POS** | `/pos` *(redirect `/barista` → `/pos`)* | **Kasir** & **Barista** | Login Google OAuth (atau mode demo khusus lokal), buka & tutup shift kasir (*Blind Close*), pesanan *walk-in*, konfirmasi bayar tunai, pembatalan dengan PIN 6 digit supervisor, antrian barista (tanpa nominal uang), potong stok otomatis, tandai bahan habis, dan lapor waste. |
| **Web Admin** | `/admin/*` | **Owner** & **Head Barista** | 8 menu Back-Office: **Ringkasan** (KPI, grafik Omzet & HPP 14 hari, donat kategori, stok terendah, transaksi & waste terbaru), **Laba/Rugi**, **Menu dan HPP**, **Stock**, **Waste**, **Tutup Kasir**, **Promo**, dan **Akses dan modul** (khusus Owner). |

### Alur Status Pesanan
```mermaid
flowchart LR
  A["pending_payment"] -->|"Kasir: konfirmasi tunai"| B["paid"]
  A -->|"Kasir: batal"| X["cancelled"]
  B -->|"Kasir: batal"| X
  B -->|"Barista: mulai (potong stok)"| C["preparing"]
  C -->|"Barista: selesai"| D["completed"]
```

---

## 2. Arsitektur, Struktur Folder & Penamaan File

Aplikasi menerapkan **Modular Monolith Berlapis** pada Next.js 15 App Router:
- **Pemisahan area bisnis:** halaman (`src/app/`), komponen UI (`src/components/`), dan layanan backend (`src/server/services/`) dikelompokkan tegas menjadi **`web-pembeli`**, **`web-pos`**, **`web-admin`**, dan **`shared`**.
- **Pemisahan lapisan backend:** `Route Handler` (tipis, validasi input & rate limit) → `Service` (aturan bisnis & RBAC) → `Repository` (persistensi PostgreSQL) → `DB` (skema Drizzle & `pg`).
- **Aturan batas impor:** komponen client (`"use client"`) **tidak boleh** mengimpor dari `src/server/`.
- **Konvensi penamaan (*Clean Code*):**
  - Komponen React: `PascalCase` dan deskriptif (`CheckoutForm.tsx`, `OrderQueueBoard.tsx`, `ProductManager.tsx`).
  - Service, helper, & variabel: `camelCase` (`customerOrderService.ts`, `posShiftService.ts`, `apiClient.ts`).
  - Kolom database & field JSON API: `snake_case` sesuai kontrak OpenAPI (`order_no`, `idempotency_key`, `opening_cash`).

```text
kopi-kami/
├── contracts/                        # Kontrak OpenAPI (openapi.yaml) & tipe TypeScript otomatis
├── src/
│   ├── app/
│   │   ├── (web-pembeli)/            # Halaman Web Pembeli (URL: /)
│   │   │   └── page.tsx
│   │   ├── (web-pos)/                # Halaman Web POS (URL: /pos, /barista)
│   │   │   ├── pos/page.tsx, pos.css
│   │   │   └── barista/page.tsx
│   │   ├── (web-admin)/              # Halaman Web Admin (URL: /admin/*)
│   │   │   └── admin/                # layout, dashboard, reports, products, inventory, waste, shifts, promos, users
│   │   ├── api/                      # REST API Route Handlers (/api/health, /api/auth/*, /api/v1/*, /api/admin/*)
│   │   ├── layout.tsx, error.tsx, globals.css
│   ├── components/
│   │   ├── web-pembeli/              # layout/, home/, menu/, cart/ (termasuk CartFlyOverlay), context/
│   │   ├── web-pos/                  # PosWorkspace, PosLoginForm, OrderQueueBoard, IngredientStockPanel, dialogs/
│   │   ├── web-admin/                # AdminLayoutShell, AdminLoginForm, DashboardOverview, ProductManager,
│   │   │                             # InventoryManager, WasteManager, ShiftAuditManager, PromoManager, ReportsAnalytics, UserManager
│   │   └── shared/                   # Komponen bersama lintas area (Icons.tsx, ProfileDropdown.tsx)
│   ├── lib/                          # Helper frontend (apiClient.ts, catalogFallback.ts, constants.ts, format.ts, theme.ts)
│   ├── types/                        # Tipe TypeScript bersama (re-export dari contracts/)
│   └── server/                       # Khusus backend (jangan diimpor dari komponen client)
│       ├── config/env.ts             # Pembacaan & validasi environment (.env)
│       ├── db/                       # index.ts, schema.ts, schema.sql, migrate.ts, seed.ts
│       ├── middleware/rateLimit.ts   # Sliding-window rate limiter (429)
│       ├── repositories/             # dbPersistence.ts (hydrasi & write-through PostgreSQL)
│       ├── lib/                      # apiResponse.ts (format seragam), auth.ts (HMAC/scrypt/cookie/Bearer)
│       └── services/
│           ├── web-pembeli/          # customerMenuService.ts, customerOrderService.ts
│           ├── web-pos/              # posOrderService.ts, posShiftService.ts, posStockService.ts
│           ├── web-admin/            # adminService.ts
│           └── shared/               # runtimeStore.ts
└── tests/
    └── qa.test.ts                    # Automated QA & security test suite (bun:test)
```

*(Tanda kurung `(web-pembeli)`, `(web-pos)`, `(web-admin)` adalah Next.js Route Groups untuk pengelompokan folder tanpa mengubah URL publik.)*

---

## 3. Daftar API yang Tersedia

Seluruh endpoint mengembalikan format respons seragam:
- **Sukses:** `{ "success": true, "data": ... }`
- **Error:** `{ "success": false, "error": { "code": "...", "message": "...", "details?": [...], "request_id": "req_..." } }`

### A. Sistem & Autentikasi
| Method & Endpoint | Fungsi | Akses |
|---|---|---|
| `GET /api/health` | Health check status server | Publik |
| `GET /api/auth/google` | Memulai login Google OAuth (`?role=kasir\|barista\|owner\|head_barista`) | Publik |
| `GET /api/auth/google/callback` | Callback Google OAuth & set cookie sesi `HttpOnly` | Publik |
| `POST /api/auth/demo-google` | Login demo lokal (diblokir `403` di `NODE_ENV=production` atau jika Google OAuth aktif) | Lokal saja |
| `POST /api/auth/login` | Login fallback PIN Barista (`BARISTA_PIN`, rate-limited) | Publik |
| `POST /api/auth/logout` | Menghapus sesi POS & Admin | Login |

### B. Web Pembeli (`/api/v1/*`)
| Method & Endpoint | Fungsi | Akses |
|---|---|---|
| `GET /api/v1/me` | Cek sesi POS yang aktif | Publik / Staf |
| `GET /api/v1/menu` | Daftar kategori, produk, opsi varian, dan ketersediaan stok real-time | Publik |
| `POST /api/v1/promos/validate` | Validasi kode promo dan hitung diskon (rate-limited) | Publik |
| `POST /api/v1/orders` | Buat pesanan pembeli; mendukung header `Idempotency-Key` (namespace `web:`, deteksi konflik payload `409`) | Publik |
| `GET /api/v1/orders/[order_no]` | Lacak status pesanan (wajib header `X-Tracking-Token` atau query `?phone=`) | Pembeli |

### C. Web POS Kasir & Barista (`/api/v1/staff/*`, `/api/v1/stock/*`)
| Method & Endpoint | Fungsi | Akses |
|---|---|---|
| `GET /api/v1/staff/orders` | Daftar antrian pesanan (Barista tidak menerima nominal uang maupun status `pending_payment`/`cancelled`) | Kasir, Barista |
| `POST /api/v1/staff/orders` | Buat pesanan *walk-in* (wajib shift aktif + mendukung `Idempotency-Key` namespace `pos:`) | Kasir |
| `POST /api/v1/staff/orders/[order_no]/payment/confirm-cash` | Konfirmasi pembayaran tunai (`pending_payment` → `paid`, wajib shift aktif) | Kasir |
| `POST /api/v1/staff/orders/[order_no]/cancel` | Batalkan pesanan (`pending_payment`/`paid` → `cancelled`, opsional `supervisor_pin` 6 digit) | Kasir |
| `POST /api/v1/staff/orders/[order_no]/start` | Mulai buat pesanan (`paid` → `preparing`) & potong stok bahan otomatis | Barista |
| `POST /api/v1/staff/orders/[order_no]/complete` | Selesaikan pesanan (`preparing` → `completed`) | Barista |
| `GET /api/v1/staff/shifts/active` | Cek shift kasir yang sedang berjalan | Kasir, Barista |
| `POST /api/v1/staff/shifts/open` | Buka shift kas dengan modal awal (`opening_cash`) | Kasir |
| `POST /api/v1/staff/shifts/close` | Tutup shift (*Blind Close* — tidak mengembalikan `expected_cash` / `cash_diff` ke kasir) | Kasir |
| `POST /api/v1/staff/waste` | Kirim laporan bahan terbuang ke antrean persetujuan Admin | Kasir, Barista |
| `GET / POST /api/v1/stock/ingredients` | Lihat snapshot stok & tambah bahan baku baru | Kasir (GET), Barista (GET/POST) |
| `POST /api/v1/stock/ingredients/[id]/adjustments` | Perbarui saldo stok bahan (menolak nilai `< 0`) | Barista |
| `POST /api/v1/stock/ingredients/[id]/mark-empty` | Tandai bahan habis (`0`) sehingga menu terkait otomatis sold-out | Barista |

### D. Web Admin (`/api/admin/*`) — Khusus **Owner** & **Head Barista**
| Method & Endpoint | Fungsi | Akses |
|---|---|---|
| `GET /api/admin/auth/me` | Cek sesi Admin aktif | Publik / Admin |
| `POST /api/admin/auth/login` | Login email & password (menolak `barista` & `kasir`, rate-limited) | Owner, Head Barista |
| `POST /api/admin/auth/logout` | Logout sesi Admin | Owner, Head Barista |
| `GET /api/admin/dashboard` | Data KPI, grafik 14 hari, donat kategori, stok terendah, transaksi & waste terbaru | Owner, Head Barista |
| `GET / POST / PUT / DELETE /api/admin/products` | Kelola menu, harga, promo, resep, HPP otomatis, dan soft delete (`deleted_at`) | Owner, Head Barista |
| `GET / POST / PUT /api/admin/ingredients` | Kelola data bahan baku & hitung ulang HPP otomatis saat harga bahan berubah | Owner, Head Barista |
| `POST /api/admin/ingredients/adjust` | Restock (dengan *moving average cost*) atau catat waste langsung | Owner, Head Barista |
| `PUT /api/admin/ingredients/adjust/[id]` | Setujui atau tolak laporan waste (hanya bisa diproses sekali) | Owner, Head Barista |
| `GET / POST / PUT /api/admin/promos` | Kelola kode voucher promo & pantau menu promo aktif | Owner, Head Barista |
| `GET /api/admin/reports/sales` | Laporan omzet, HPP, laba bersih, margin, dan daftar transaksi (`?range=today\|week\|month`) | Owner, Head Barista |
| `GET /api/admin/reports/shifts` | Audit shift kasir termasuk `expected_cash`, `physical_cash`, dan `diff` | Owner, Head Barista |
| `GET / POST / PUT /api/admin/users` | Kelola akun Web Admin (`owner` & `head_barista`) dan PIN 6 digit (tidak bisa turunkan/nonaktifkan akun sendiri) | **Owner saja** |

---

## 4. Skema Database PostgreSQL

Didefinisikan di [src/server/db/schema.ts](src/server/db/schema.ts) dan [src/server/db/schema.sql](src/server/db/schema.sql) (13 tabel, seluruh primary key berupa `UUID`):

| Tabel | Jenis | Kolom Penting & Constraint |
|---|---|---|
| `categories` | Master | `name` (`UNIQUE`), `sort_order` |
| `products` | Master | `category_id` (FK), `name` (`UNIQUE`), `base_price`, `is_featured`, `is_available`, `is_promo`, `discount_percent`, `cost_price`, `deleted_at` (soft delete) |
| `option_groups` | Master | `name` (`UNIQUE`), `type` (`single\|multi`), `is_required`, `sort_order` |
| `option_items` | Master | `group_id` (FK cascade), `label`, `price_delta`, `is_default`; unik pada `(group_id, label)` |
| `product_option_groups` | Master | PK gabungan `(product_id, group_id)` |
| `promos` | Master | `code` (`UNIQUE`), `discount_type` (`PERCENT\|FIXED`), `value`, `is_active` |
| `staff_users` | Master | `name`, `email` (`UNIQUE`), `role` (`owner\|head_barista\|barista\|kasir`), `is_active`, `password_hash`, `pin_hash` |
| `ingredients` | Master | `key` (`UNIQUE`), `name`, `unit`, `cost_per_unit`, `current_stock` (`CHECK >= 0`), `min_stock` |
| `product_recipes` | Master | PK gabungan `(product_id, ingredient_id)`, `qty` (takaran BOM per porsi) |
| `shifts` | **Transaksi** | `cashier_id`, `cashier_name`, `opened_at`, `closed_at`, `opening_cash`, `expected_cash`, `physical_cash`, `cash_diff`, `note` |
| `orders` | **Transaksi** | `order_no` (`UNIQUE`), `tracking_token`, `source` (`web\|pos`), `shift_id` (FK → `shifts.id`), `idempotency_key` (`UNIQUE`), `idempotency_hash`, `payment_method` (`qris\|cash`), `payment_status`, `status` (`pending_payment\|paid\|preparing\|completed\|cancelled`), `subtotal`, `discount`, `total`, `cancel_json` |
| `order_items` | **Transaksi** | `order_id` (FK cascade), `product_id` (FK), snapshot `product_name`, `qty`, `unit_price`, `cost_snapshot`, `line_total`, `options_json` |
| `waste_logs` | **Transaksi** | `ingredient_id` (FK), `qty`, `reason`, `reported_by`, `status` (`pending\|approved\|rejected`), `created_at` |

```mermaid
erDiagram
  categories ||--o{ products : "punya"
  products ||--o{ product_option_groups : "opsi"
  option_groups ||--o{ product_option_groups : "dipakai"
  option_groups ||--o{ option_items : "berisi"
  products ||--o{ product_recipes : "resep"
  ingredients ||--o{ product_recipes : "bahan"
  ingredients ||--o{ waste_logs : "terbuang"
  shifts ||--o{ orders : "mencatat"
  orders ||--o{ order_items : "berisi"
  products ||--o{ order_items : "dipesan"
```

---

## 5. Technology Stack & Library

### Technology Stack
- **Runtime & Package Manager:** Bun (`v1.4+`)
- **Framework Fullstack:** Next.js 15 (App Router) + React 19
- **Bahasa & Styling:** TypeScript 5.9 (strict mode) + Tailwind CSS 4 (`@tailwindcss/postcss`)
- **Database & ORM:** PostgreSQL + Drizzle ORM
- **Validasi & Kontrak:** Zod + OpenAPI 3 (`openapi-typescript`)
- **Keamanan & Autentikasi:** Google OAuth 2.0, HMAC-SHA256 signed `HttpOnly` cookie / `Bearer Token`, dan `scrypt` password/PIN hashing (`node:crypto`)

### Daftar Library (`package.json`)
| Paket | Kategori | Fungsi |
|---|---|---|
| `next` (`^15.5.29`), `react` & `react-dom` (`^19.0.0`) | Runtime | Framework halaman web, Server Components, dan API Route Handlers |
| `drizzle-orm` (`^0.45.4`) & `pg` (`^8.23.1`) | Database | ORM tipe-aman dan driver koneksi PostgreSQL |
| `zod` (`^4.6.7`) | Validasi | Validasi payload request & skema input di seluruh endpoint |
| `tailwindcss` (`^4.3.5`) & `@tailwindcss/postcss` | Styling | Utilitas CSS dan kompilasi stylesheet |
| `drizzle-kit` (`^0.31.11`) | Dev Tool | Push/generate migrasi skema & Drizzle Studio |
| `openapi-typescript` (`^7.13.0`) | Dev Tool | Generate tipe TypeScript otomatis dari `contracts/openapi.yaml` |
| `eslint` (`^9.0.0`), `eslint-config-next`, `prettier` | Kualitas Kode | Linting & pemformatan kode otomatis |
| `typescript` (`^5.9.0`), `@types/bun`, `@types/node`, `@types/pg`, `@types/react` | Typing | Pengecekan tipe statis |

---

## 6. Cara Setup Project

### Prasyarat
- **Bun** `>= 1.4` ([bun.sh](https://bun.sh))
- **PostgreSQL** `>= 15` (lokal atau managed seperti Neon / Supabase)

### Langkah Setup
1. Clone repositori dan instal dependensi:
   ```bash
   git clone https://github.com/zaiy0/myweb.git
   cd myweb
   bun install
   ```
2. Salin `.env.example` menjadi `.env` lalu isi variabel penting:
   ```bash
   cp .env.example .env
   ```
   Variabel utama di `.env`:
   - `DATABASE_URL` — string koneksi PostgreSQL
   - `AUTH_SECRET` — rahasia penandatanganan sesi (wajib minimal **32 karakter acak** di production)
   - `BARISTA_PIN` — PIN login fallback barista
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, dan whitelist email (`POS_KASIR_EMAILS`, `POS_BARISTA_EMAILS`, `ADMIN_OWNER_EMAILS`, `ADMIN_HEAD_BARISTA_EMAILS`) untuk login Google OAuth
3. Sinkronkan skema database dan isi data awal (menu, promo `SELA10`, dan akun staf awal):
   ```bash
   bun run db:push
   # atau jalankan SQL langsung: bun run db:migrate
   bun run db:seed
   ```
4. *(Opsional)* Generate ulang tipe OpenAPI setiap kali `contracts/openapi.yaml` diubah:
   ```bash
   bun run api:types
   ```

---

## 7. Cara Menjalankan Aplikasi

### Mode Development
```bash
bun run dev
```

### Mode Production
```bash
bun run build
bun run start
```

### Akses Halaman
- **Web Pembeli:** `http://localhost:3000`
- **Web POS (Kasir & Barista):** `http://localhost:3000/pos`
- **Web Admin (Owner & Head Barista):** `http://localhost:3000/admin`
- **Health Check API:** `http://localhost:3000/api/health`

---

## 8. Cara Test & Verifikasi Aplikasi

```bash
bun test           # Menjalankan 7 skenario QA & keamanan di tests/qa.test.ts
bun run lint       # Pemeriksaan ESLint
bunx tsc --noEmit  # Pengecekan tipe TypeScript menyeluruh
bun run build      # Verifikasi production build seluruh halaman & API
```

**Cakupan 7 skenario di `tests/qa.test.ts`:**
1. Perhitungan harga, opsi, promo `SELA10`, serta *idempotency* pembeli (retry aman + `409 idempotency_conflict`).
2. Validasi shift aktif wajib & *idempotency* pesanan *walk-in* kasir.
3. Penolakan menu *sold-out* saat bahan baku habis (`409 product_unavailable`).
4. RBAC Barista (tanpa nominal uang & tanpa `pending_payment`/`cancelled`) serta alur status ketat tanpa `ready`.
5. Penolakan stok minus (`< 0`), larangan Kasir mengubah stok (`403`), dan rate limiting (`429`).
6. Admin RBAC (tolak barista & kasir, pembatasan 2 role admin `owner` & `head_barista`, larangan turunkan role sendiri), Soft Delete, hitung ulang HPP otomatis, *Blind Close* + audit selisih, review waste sekali proses, dan PIN 6 digit.
7. Format respons seragam pada Route Handler (`/api/health`) serta pemblokiran `demo-google` (`403`) di production.

---

## 9. Saran Optimasi, Perbaikan & Minimalisir Bug/Kerentanan (Patch Berikutnya)

### A. Keamanan & Kerentanan (Prioritas Tinggi)
1. **Hapus/nonaktifkan kredensial demo di production:** pastikan akun seed (`password123`, PIN `123456`) segera diganti setelah deploy, dan nonaktifkan fallback `BARISTA_PIN = "1234"` saat `NODE_ENV=production` jika env tidak diisi.
2. **Proteksi CSRF eksplisit untuk endpoint mutasi cookie:** meskipun cookie sudah `HttpOnly` dan `SameSite=Lax`, tambahkan pengecekan header `Origin` / `Referer` di middleware untuk seluruh request `POST`/`PUT`/`DELETE` berbasis cookie.
3. **Rate limiter terdistribusi (Redis / Upstash):** `src/server/middleware/rateLimit.ts` saat ini memakai `Map` di memori (hanya akurat untuk 1 instance server dan reset saat restart). Pindahkan ke Redis jika aplikasi berjalan di banyak instance atau serverless.
4. **Hapus atau pindahkan endpoint login PIN lama (`/api/auth/login`)** jika seluruh staf POS sudah menggunakan Google OAuth + whitelist email.

### B. Integritas Data & Pencegahan Race Condition
5. **Persistensi penuh untuk seluruh mutasi Admin:** lengkapi write-through PostgreSQL pada `dbPersistence.ts` untuk `products`, `product_recipes`, `promos`, dan tabel `stock_logs` baru agar tidak ada satu pun mutasi yang hanya hidup di `runtimeStore.ts`.
6. **Row-level locking (`SELECT ... FOR UPDATE`) saat potong stok & tutup shift:** jalankan pengecekan dan pengurangan stok di dalam satu transaksi PostgreSQL atomik agar dua pesanan bersamaan tidak bisa membuat stok minus atau *oversell*.
7. **Idempotency pada konfirmasi bayar tunai & pembatalan:** tambahkan dukungan `Idempotency-Key` pada aksi kasir `confirm-cash` dan `cancel` agar klik ganda atau jaringan lambat tidak menimbulkan error `409` palsu di UI kasir.

### C. Performa, UX & Stabilitas
8. **Ganti polling 3 detik dengan Server-Sent Events (SSE) / Realtime:** saat ini `PosWorkspace.tsx` dan `CustomerStoreProvider.tsx` melakukan polling tiap 3 detik. Beralih ke SSE akan memangkas jumlah request server secara drastis dan membuat pembaruan status instan.
9. **Paginasi pada riwayat pesanan, laporan, dan waste:** tambahkan `limit`/`cursor` pada `/api/v1/staff/orders` dan `/api/admin/reports/sales` agar performa tetap cepat saat transaksi sudah ribuan baris.
10. **Automated E2E Test & Audit Dependensi:** tambahkan E2E test (Playwright) untuk alur kritis (Pembeli checkout → Kasir buka shift & konfirmasi → Barista proses → Admin audit) serta jalankan `bun audit` secara berkala (termasuk upgrade ESLint saat `eslint-config-next` mendukung ESLint 10).
11. **Fitur Bisnis Tahap Berikutnya:** integrasi *payment gateway* QRIS asli (webhook idempoten berdasarkan `event_id`) dan penambahan metode pembayaran **Debit** sesuai roadmap.
