import { STORE_INFO } from "@/lib/constants";

export function LocationSection() {
  return (
    <section id="lokasi" style={{ paddingBottom: "64px" }}>
      <div className="kk-visit kk-glass">
        <div>
          <h3>Kunjungi kami</h3>
          <p>{STORE_INFO.address}</p>
          <p>{STORE_INFO.hoursLabel}</p>
          <p>WhatsApp {STORE_INFO.whatsapp}</p>
        </div>
        <div>
          <h3>Ambil tanpa antre</h3>
          <p>
            Pesan dari ponselmu, lalu tunjukkan nomor pesanan saat statusnya
            siap.
          </p>
          <a className="kk-cta" href="#menu" style={{ marginTop: "12px" }}>
            Pesan sekarang
          </a>
        </div>
      </div>
    </section>
  );
}
