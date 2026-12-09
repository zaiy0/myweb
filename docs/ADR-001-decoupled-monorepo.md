# ADR-001: Arsitektur Decoupled Frontend & Backend dalam Satu Monorepo

- **ID:** ADR-001
- **Judul:** Memisahkan Aplikasi Menjadi Frontend Web & Backend API (Decoupled Architecture) dalam Satu Monorepo
- **Status:** Diganti (oleh ADR-003)

## Konteks
Aplikasi **Kopi Kami** sebelumnya menyatukan UI dan API dalam satu proyek Next.js (Monolith). Pendekatan Monolith dinilai membingungkan saat development, dan ke depannya aplikasi mobile juga mungkin dibuat.

## Masalah
Bagaimana memisahkan sistem agar jelas saat development, tetap sederhana untuk 1 kedai kopi, dan siap untuk aplikasi mobile?

## Alternatif
1. Modular Monolith di Next.js (ditolak: membingungkan saat development).
2. Frontend & Backend Terpisah (1 Web App + 1 Backend API dalam 1 Monorepo, 1 PostgreSQL).
3. Multi-Frontend (3 Web App terpisah) + 1 Backend API.
4. Microservices (banyak layanan backend terpisah).

## Keputusan
Menggunakan arsitektur **Decoupled** dalam satu **Monorepo (`npm workspaces`)**:
- `apps/web`: Frontend Web tunggal (Next.js App Router) yang dipisahkan rapi per area (`customer`, `pos`, `admin`). Tidak boleh mengakses database langsung.
- `apps/api`: Backend REST API khusus logika bisnis, validasi, autentikasi, hak akses, dan akses PostgreSQL (`/api/auth/*`, `/api/v1/*`, `/api/admin/*`).
- `packages/contracts`: Kontrak OpenAPI dan tipe TypeScript bersama.

## Alasan
- Batas tanggung jawab UI dan API sangat jelas saat development.
- Solusi non-monolith paling sederhana yang cukup untuk skala 1 kedai.
- Aplikasi mobile nanti tinggal memanggil `apps/api` yang sama tanpa mengubah server.
- Integritas data (pesanan, potong stok, shift, dan unique `idempotency_key`) tetap aman dalam 1 transaksi PostgreSQL.

## Konsekuensi
- **Untung:** kode lebih jelas, mudah dites terpisah, siap untuk mobile.
- **Rugi:** menjalankan 2 proses (`apps/web` port 3000 & `apps/api` port 4000) saat development dan deploy; perlu konfigurasi CORS/proxy agar cookie berjalan mulus.
