# Kopi kami

Web app Kopi Kami dibuat dengan **Next.js (App Router)**, **Tailwind CSS**, dan **PostgreSQL**.

## Kontrak API (Contract-First)

Seluruh modul (**Web Pembeli**, **POS**, dan **ERP**) mengacu pada satu kontrak resmi:
- **OpenAPI Spec:** [kopi-kami-openapi.yaml](./kopi-kami-openapi.yaml)
- **Panduan & Gap Analysis:** [API_CONTRACT.md](./API_CONTRACT.md)
- **Tipe TypeScript (otomatis):** `src/types/openapi.generated.ts` (akses via `src/types/api.ts`)

Setiap kali `kopi-kami-openapi.yaml` diperbarui, jalankan:
```bash
npm run api:types
```

## Menjalankan

Pastikan PostgreSQL sudah terpasang (lokal atau cloud seperti Neon/Supabase) dan database sudah dibuat.

```bash
npm install
cp .env.example .env          # sesuaikan DATABASE_URL dan BARISTA_PIN
npm run db:migrate            # buat tabel
npm run db:seed               # isi menu contoh dan promo kami10
npm run dev
```

- Pelanggan: http://localhost:3000
- Barista: http://localhost:3000/barista (masuk dengan `BARISTA_PIN`)

## Struktur

```
src/app/            routing & halaman (tipis)
src/components/     ui/ (generik) dan features/ (per fitur)
src/services/       logika bisnis (harga, promo, pesanan)
src/repositories/   akses PostgreSQL
src/lib/            konstanta, validasi, util
db/schema.sql       skema database
scripts/            migrate & seed
```

Aturan utama: komponen UI tidak mengakses database; seluruh harga dan diskon dihitung ulang di server (`quoteService`).
