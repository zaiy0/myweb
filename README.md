# Kopi Sela

Web app pemesanan kopi: pesan dari ponsel, ambil di kasir tanpa antre. Dibuat dengan **Next.js (App Router)**, **Tailwind CSS**, dan **PostgreSQL**. Konsep ada di [konsep.md](./konsep.md), rencana kerja di [issue.md](./issue.md).

## Menjalankan

Pastikan PostgreSQL sudah terpasang (lokal atau cloud seperti Neon/Supabase) dan database sudah dibuat.

```bash
npm install
cp .env.example .env          # sesuaikan DATABASE_URL dan BARISTA_PIN
npm run db:migrate            # buat tabel
npm run db:seed               # isi menu contoh dan promo SELA10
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
