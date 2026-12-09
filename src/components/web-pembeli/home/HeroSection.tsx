"use client";

import { HeroArtwork } from "@/components/shared/Icons";
import { getGreeting } from "@/lib/format";
import { useEffect, useState } from "react";

export function Hero() {
  const [greeting, setGreeting] = useState("Selamat siang");

  useEffect(() => {
    setGreeting(getGreeting(new Date().getHours()));
  }, []);

  return (
    <section className="kk-hero" id="home" aria-label="Pembuka">
      <div className="kk-greet">
        <b>{greeting}</b>
        <span>Waktunya rehat kopi.</span>
      </div>

      <div>
        <h1>Pesan sekarang, ambil di kelas kami.</h1>
        <p className="kk-lead">
          Pilih menu, atur suhu dan gula, lalu ambil tanpa antre di kasir.
        </p>
        <a className="kk-cta" href="#menu">
          Lihat menu
        </a>
      </div>

      <div className="kk-art">
        <HeroArtwork />
        <div className="kk-badge kk-glass">Ambil tanpa antre</div>
      </div>
    </section>
  );
}
