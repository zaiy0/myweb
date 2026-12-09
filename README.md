# Kopi Kami

Aplikasi pemesanan kopi, POS kasir/barista, dan panel admin untuk **Kopi Kami** dibuat dengan **Next.js 15 (App Router)**, **React 19**, **Tailwind CSS 4**, **PostgreSQL**, **Drizzle ORM**, dan **Zod** dengan struktur **Modular Monolith Berlapis** (ADR-003).

## Dokumentasi Arsitektur
- **SRS Ringkas:** [docs/SRS.md](docs/SRS.md)
- **ADR-003 (Next.js Modular Monolith Berlapis):** [docs/ADR-003-nextjs-modular-monolith.md](docs/ADR-003-nextjs-modular-monolith.md)
- **Panduan Deployment:** [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)
- **Laporan Perubahan:** [issue.md](issue.md)
- **Kontrak OpenAPI:** [contracts/openapi.yaml](contracts/openapi.yaml)

## Struktur Folder

```text
kopi-kami/
├── contracts/             # Kontrak OpenAPI (openapi.yaml) & tipe TypeScript otomatis
├── docs/                  # SRS, ADR, dan panduan deployment
├── src/
│   ├── app/
│   │   ├── (web-pembeli)/ # Halaman Web Pembeli (/)
│   │   ├── (web-pos)/     # Halaman Web POS & Barista (/pos, /barista)
│   │   ├── (web-admin)/   # Halaman Web Admin (/admin/*)
│   │   └── api/           # API Route Handlers (/api/*)
│   ├── components/
│   │   ├── web-pembeli/   # Komponen UI khusus pembeli
│   │   ├── web-pos/       # Komponen UI khusus kasir & barista
│   │   ├── web-admin/     # Komponen UI khusus owner & head barista
│   │   └── shared/        # Komponen UI bersama (Icons)
│   ├── lib/               # Helper frontend (apiClient, format, theme, constants)
│   ├── types/             # Tipe TypeScript bersama (re-export dari contracts/)
│   └── server/            # Khusus backend (jangan diimpor dari komponen client)
│       ├── config/        # Pembacaan environment (.env)
│       ├── db/            # Koneksi PostgreSQL, skema Drizzle, schema.sql, migrate, seed
│       ├── middleware/    # Rate limiter
│       ├── repositories/  # Persistensi PostgreSQL
│       ├── services/      # Logika bisnis per area (web-pembeli, web-pos, web-admin, shared)
│       └── lib/           # Auth cookie/HMAC/scrypt, format respons seragam
└── tests/                 # Automated QA & security test suite
```

## Menjalankan Lokal

1. Salin `.env.example` menjadi `.env` lalu isi `DATABASE_URL` dan `AUTH_SECRET`.
2. Instal dependensi, siapkan database, dan jalankan server:
   ```bash
   npm install
   npm run db:push
   npm run db:seed
   npm run dev
   ```

- **Web Pembeli:** http://localhost:3000
- **POS Kasir & Barista:** http://localhost:3000/pos
- **Admin Control Center:** http://localhost:3000/admin
- **Health Check API:** http://localhost:3000/api/health

## Pengujian & Verifikasi

```bash
npm run api:types  # generate ulang tipe TypeScript dari contracts/openapi.yaml
npm test           # jalankan QA & security test suite
npm run lint       # ESLint
npm run build      # production build Next.js
```
