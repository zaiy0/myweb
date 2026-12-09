# Panduan Deployment & Perawatan — Kopi Kami

## 1. Arsitektur Produksi (1 Proses Next.js + PostgreSQL)
Sesuai **ADR-003**, aplikasi **Kopi Kami** berjalan sebagai satu proses Next.js 15 (port `3000`) yang melayani seluruh halaman web (`/`, `/pos`, `/barista`, `/admin/*`) sekaligus REST API (`/api/auth/*`, `/api/v1/*`, `/api/admin/*`, `/api/health`) dengan **PostgreSQL** sebagai penyimpanan data permanen.

## 2. Checklist Sebelum Rilis
1. Isi `.env` berdasarkan `.env.example`:
   - `NODE_ENV=production`
   - `AUTH_SECRET` minimal 32 karakter acak
   - `DATABASE_URL` mengarah ke PostgreSQL produksi
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, serta whitelist email per role
2. Jalankan migrasi & seed awal:
   ```bash
   npm run db:push
   npm run db:seed
   ```
3. Pastikan verifikasi lulus:
   ```bash
   npm test
   npm run lint
   npm run build
   ```
4. Jalankan server produksi:
   ```bash
   npm start
   ```
5. Verifikasi keamanan:
   - `POST /api/auth/demo-google` mengembalikan `403`.
   - `GET /api/health` mengembalikan `{ "success": true, "data": { "status": "ok", ... } }`.

## 3. Backup & Perawatan Harian
- Jadwalkan `pg_dump` harian di luar jam operasional kedai (misal pukul 02.00):
  ```bash
  pg_dump "$DATABASE_URL" -Fc -f "/backups/kopi_kami_$(date +%F).dump"
  ```
- Uji restore berkala ke database staging minimal sebulan sekali.
- Pantau `GET /api/health` selama jam operasional kedai.
