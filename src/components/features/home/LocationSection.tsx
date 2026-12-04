import { Section } from "@/components/ui/Section";
import { STORE_INFO } from "@/lib/constants";
import Link from "next/link";

export function LocationSection() {
  return (
    <>
      <Section id="lokasi" title="Kunjungi kami">
        <ul className="space-y-1 text-coffee-700">
          <li>📍 {STORE_INFO.address}</li>
          <li>🕗 {STORE_INFO.hoursLabel}</li>
          <li>💬 WhatsApp {STORE_INFO.whatsapp}</li>
        </ul>
      </Section>

      <section className="mx-auto max-w-5xl px-4 py-6">
        <div className="rounded-3xl bg-coffee-600 p-8 text-white">
          <h2 className="text-2xl font-bold">Ambil tanpa antre</h2>
          <p className="mt-1 text-coffee-50">
            Pesan dari ponselmu, lalu tunjukkan nomor pesanan saat statusnya siap.
          </p>
          <Link
            href="/#menu"
            className="mt-4 inline-block rounded-full bg-white px-6 py-2.5 font-semibold text-coffee-700"
          >
            Pesan sekarang
          </Link>
        </div>
      </section>
    </>
  );
}
