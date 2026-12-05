"use client";

import type { PosRole } from "@/lib/googleAuth";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface PosLoginProps {
  googleConfigured: boolean;
  errorCode?: string;
}

const ERROR_MESSAGES: Record<string, string> = {
  oauth_cancelled: "Login Google dibatalkan.",
  invalid_state: "Sesi login kedaluwarsa. Coba lagi.",
  token_exchange_failed: "Gagal menukar token Google. Cek Client ID & Secret.",
  userinfo_failed: "Gagal membaca profil Google.",
  google_not_configured: "GOOGLE_CLIENT_ID belum diatur di .env.",
  email_not_authorized: "Email Google kamu tidak terdaftar sebagai staf POS.",
  oauth_error: "Terjadi kendala saat menghubungkan ke Google.",
};

export function PosLogin({ googleConfigured, errorCode }: PosLoginProps) {
  const router = useRouter();
  const [role, setRole] = useState<PosRole>("kasir");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(
    errorCode ? ERROR_MESSAGES[errorCode] ?? "Login gagal." : "",
  );

  const handleDemoGoogle = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/demo-google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      if (!res.ok) {
        setError("Gagal masuk mode demo.");
        return;
      }
      router.refresh();
    } catch {
      setError("Koneksi bermasalah.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pos-root pos-login">
      <div className="pos-lc kk-glass">
        <span className="pos-logo">
          <svg aria-hidden="true">
            <use href="#cup" />
          </svg>
        </span>
        <h1>Masuk POS Kopi Kami</h1>
        <small style={{ color: "var(--mu)" }}>
          Pilih peran tugasmu, lalu masuk menggunakan akun Google.
        </small>

        <fieldset className="pos-sg">
          <legend className="sr-only">Pilih peran</legend>
          <label
            className={`pos-so ${role === "kasir" ? "active" : ""}`}
            onClick={() => setRole("kasir")}
          >
            <input
              type="radio"
              name="role"
              checked={role === "kasir"}
              onChange={() => setRole("kasir")}
              style={{ position: "absolute", opacity: 0 }}
            />
            <span className="pos-av">K</span>
            <span style={{ flex: 1, fontWeight: 700 }}>Kasir</span>
            <span className="pos-pill n">Pembayaran &amp; Struk</span>
          </label>

          <label
            className={`pos-so ${role === "barista" ? "active" : ""}`}
            onClick={() => setRole("barista")}
          >
            <input
              type="radio"
              name="role"
              checked={role === "barista"}
              onChange={() => setRole("barista")}
              style={{ position: "absolute", opacity: 0 }}
            />
            <span className="pos-av">B</span>
            <span style={{ flex: 1, fontWeight: 700 }}>Barista</span>
            <span className="pos-pill n">Racik &amp; Stok</span>
          </label>
        </fieldset>

        {error && (
          <p style={{ color: "var(--late)", fontSize: "14px", margin: "8px 0 0" }} role="alert">
            {error}
          </p>
        )}

        {googleConfigured ? (
          <a
            href={`/api/auth/google?role=${role}`}
            className="pos-google-btn"
          >
            <GoogleIcon />
            <span>Masuk dengan Google</span>
          </a>
        ) : (
          <>
            <button
              type="button"
              className="pos-google-btn"
              disabled={loading}
              onClick={handleDemoGoogle}
            >
              <GoogleIcon />
              <span>
                {loading
                  ? "Masuk…"
                  : `Masuk dengan Google (Mode Demo ${role === "kasir" ? "Kasir" : "Barista"})`}
              </span>
            </button>
            <p style={{ margin: "10px 0 0", fontSize: "12px", color: "var(--mu)" }}>
              Untuk OAuth Google produksi, tambahkan <code>GOOGLE_CLIENT_ID</code> dan{" "}
              <code>GOOGLE_CLIENT_SECRET</code> di <code>.env</code>.
            </p>
          </>
        )}

        <p style={{ margin: "16px 0 0", fontSize: "13px", color: "var(--mu)" }}>
          <b>Kasir</b>: konfirmasi pembayaran, pesan di kasir, pembatalan, dan struk.{" "}
          <b>Barista</b>: membuat pesanan yang sudah dibayar dan mengatur stok bahan, tanpa akses ke data pembayaran.
        </p>
      </div>
    </div>
  );
}

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.08 3.56-5.15 3.56-8.65z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.94-2.91l-3.87-3a7.17 7.17 0 0 1-10.67-3.77H1.41v3.09A12 12 0 0 0 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.4 14.32a7.22 7.22 0 0 1 0-4.64V6.59H1.41a12 12 0 0 0 0 10.82l3.99-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.23 0 12 0A12 12 0 0 0 1.41 6.59l3.99 3.09A7.17 7.17 0 0 1 12 4.75z"
      />
    </svg>
  );
}
