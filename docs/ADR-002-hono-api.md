# ADR-002: Memilih Hono (Node.js) sebagai Framework Backend untuk `apps/api`

- **ID:** ADR-002
- **Judul:** Memilih Hono (`@hono/node-server`) sebagai Framework Backend untuk `apps/api`
- **Status:** Diganti (oleh ADR-003)

## Konteks
Route API sebelumnya berada di Next.js Route Handlers yang memakai standar Web `Request`/`Response`, TypeScript, dan Zod.

## Masalah
Framework backend apa yang paling sederhana dan ringan untuk memindahkan seluruh API ke `apps/api`?

## Alternatif
1. Hono (`@hono/node-server`)
2. Next.js (API-only)
3. Express / Fastify

## Keputusan
Menggunakan **Hono** di atas Node.js (`@hono/node-server`) untuk `apps/api`.

## Alasan
- Sangat ringan, startup cepat, dan hemat RAM saat dijalankan berdampingan dengan `apps/web` (Next.js).
- Berbasis standar Web `Request`/`Response` sehingga pemindahan kode dari Next.js Route Handlers cepat dan minim perubahan.
- Middleware bawaan (CORS, cookie) rapi dan TypeScript-first.

## Konsekuensi
- **Untung:** performa cepat, kode tipis dan mudah dipelajari developer junior, murni fokus pada REST API.
- **Rugi:** tim perlu mengenal dasar routing dan context `c` milik Hono.
