const ITEMS = [
  { icon: "#cup", title: "Pesan online", desc: "Lihat menu dan pesan dari ponsel." },
  { icon: "#i-bolt", title: "Tanpa antre", desc: "Ambil saat statusnya siap." },
  { icon: "#i-set", title: "Sesuai seleramu", desc: "Atur suhu, gula, dan topping." },
  { icon: "#i-qr", title: "Bayar QRIS", desc: "Cepat lewat e-wallet favoritmu." },
];

export function Benefits() {
  return (
    <section className="kk-feat" aria-label="Keunggulan">
      {ITEMS.map((item) => (
        <div key={item.title}>
          <svg aria-hidden="true">
            <use href={item.icon} />
          </svg>
          <b>{item.title}</b>
          <span>{item.desc}</span>
        </div>
      ))}
    </section>
  );
}
