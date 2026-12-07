"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div style={{ maxWidth: "420px", margin: "80px auto", textAlign: "center", padding: "0 16px" }}>
      <h1>Ups, ada yang salah</h1>
      <p style={{ color: "var(--mu)", margin: "12px 0 24px" }}>
        Halaman gagal dimuat. Coba lagi sebentar.
      </p>
      <button type="button" className="kk-cta" onClick={reset}>
        Coba lagi
      </button>
    </div>
  );
}
