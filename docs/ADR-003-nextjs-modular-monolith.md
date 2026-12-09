# ADR-003: Menyatukan Aplikasi Menjadi Satu Proyek Next.js (Modular Monolith Berlapis)

- **ID:** ADR-003
- **Judul:** Menyatukan Aplikasi Menjadi Satu Proyek Next.js (Modular Monolith Berlapis)
- **Status:** Disetujui *(menggantikan ADR-001 dan ADR-002)*

## Konteks
Setelah mengevaluasi arsitektur terpisah (Next.js + Hono), diputuskan untuk menyederhanakan operasional menjadi satu proyek Next.js saja (1 framework, 1 proses, 1 deploy) sambil mempertahankan seluruh kerapian struktur dan perbaikan fungsional/keamanan.

## Masalah
Bagaimana menyederhanakan arsitektur menjadi Next.js saja tanpa mengorbankan batas tanggung jawab kode, keamanan, dan kesiapan API untuk aplikasi mobile di masa depan?

## Alternatif
1. Tetap Next.js + Hono terpisah (2 proses).
2. 2 proyek Next.js terpisah (2 proses, lebih boros RAM).
3. 1 proyek Next.js dengan struktur berlapis yang rapi (Modular Monolith Berlapis).

## Keputusan
Menggabungkan `apps/web` dan `apps/api` menjadi satu proyek Next.js 15 (App Router) dengan pemisahan folder tegas:
- `src/app/` — halaman web (`/`, `/pos`, `/barista`, `/admin/*`) & API Route Handlers (`/api/*`)
- `src/components/` — komponen UI dipisah per area (`customer/`, `pos/`, `admin/`, `ui/`)
- `src/server/` — khusus backend (`config/`, `db/`, `repositories/`, `services/`, `lib/`, `middleware/`)
- `contracts/` — kontrak OpenAPI (`openapi.yaml`) & tipe TypeScript bersama (`openapi.generated.ts`)
- `docs/` — dokumentasi SRS, ADR, dan deployment

## Alasan
- Operasional paling sederhana: 1 framework, 1 perintah `npm run dev`, 1 proses deploy.
- Cookie login dan API berjalan di 1 origin tanpa perlu konfigurasi reverse proxy antar port.
- Seluruh perbaikan tetap utuh: format respons seragam `{ success, data }`, pencegahan pesanan ganda (pembeli & kasir), persistensi PostgreSQL, penghapusan status `ready` (`/complete`), stok `>= 0`, Blind Close, dan RBAC.
- API `/api/v1/*` tetap terisolasi dan memakai kontrak OpenAPI sehingga aplikasi mobile tetap bisa memakainya di masa depan.

## Konsekuensi
- **Untung:** mudah dijalankan, mudah di-deploy, halaman server dapat memanggil service secara langsung tanpa latensi HTTP ekstra.
- **Rugi:** UI dan API di-build dan di-deploy bersamaan; developer wajib disiplin tidak mengimpor `src/server/` dari komponen client (`"use client"`).
