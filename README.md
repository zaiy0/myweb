# Kopi Kami

Web app pemesanan kopi & POS kasir/barista dibuat dengan **Next.js (App Router)**, **Tailwind CSS**, **PostgreSQL**, dan **Drizzle ORM**.

## Kontrak API (Contract-First)

Seluruh modul mengacu pada kontrak OpenAPI:
- **Panduan & Gap Analysis:** [API_CONTRACT.md](./API_CONTRACT.md)
- **Dokumentasi Lengkap:** [issue.md](./issue.md)
- **Tipe TypeScript (otomatis):** `src/types/openapi.generated.ts` (akses via `src/types/api.ts`)

Setiap kali file OpenAPI YAML diperbarui, jalankan:
```bash
npm run api:types
```

## Menjalankan

```bash
npm install
# buat file .env (DATABASE_URL, GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, AUTH_SECRET)
npm run db:push               # sinkronkan skema Drizzle ke PostgreSQL (atau npm run db:migrate)
npm run db:seed               # isi menu contoh dan promo SELA10
npm run db:studio             # (opsional) buka Drizzle Studio GUI
npm run dev
```

- **Web Pembeli:** http://localhost:3000
- **POS Kasir & Barista:** http://localhost:3000/pos (login Google OAuth atau mode demo lokal)

## Pengujian

```bash
npm test          # automated QA unit & integration tests
npm run lint      # ESLint
npm run build     # production build
```

## Struktur

```text
src/app/            routing, halaman (/ & /pos), & API Route Handlers (/api/v1/*)
src/components/     ui/ (Icons) dan features/ (home, menu, cart, store, pos, layout)
src/services/       logika bisnis (v1MenuService, v1OrderService, posOrderService, stockService)
src/lib/            db, googleAuth, rateLimit, apiResponse, format, theme, constants
db/schema.sql       skema PostgreSQL (UUID)
scripts/            migrate & seed
tests/              automated QA test suite
```
