"use client";

import { getGreeting } from "@/lib/format";
import Link from "next/link";
import { useEffect, useState } from "react";

export function Hero() {
  const [greeting, setGreeting] = useState("Halo");

  useEffect(() => {
    setGreeting(getGreeting(new Date().getHours()));
  }, []);

  return (
    <section id="home" className="bg-latte">
      <div className="mx-auto max-w-5xl px-4 py-14">
        <p className="text-sm font-semibold text-coffee-600">
          {greeting} · Waktunya rehat kopi.
        </p>
        <h1 className="mt-2 text-4xl font-extrabold leading-tight sm:text-5xl">
          Pesan sekarang, ambil di kelas kami.
        </h1>
        <p className="mt-3 max-w-xl text-coffee-700">
          Pilih menu, atur suhu dan gula, lalu ambil tanpa antre di kasir.
        </p>
        <Link
          href="/#menu"
          className="mt-6 inline-block rounded-full bg-coffee-600 px-6 py-3 font-semibold text-white hover:bg-coffee-700"
        >
          Lihat menu
        </Link>
      </div>
    </section>
  );
}
