"use client";

import { useState, type FormEvent } from "react";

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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(
    errorCode ? ERROR_MESSAGES[errorCode] ?? "Login gagal." : "",
  );

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error?.message ?? "Email atau password salah.");
        return;
      }
      window.location.assign("/pos");
    } catch {
      setError("Koneksi bermasalah.");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (googleConfigured) {
      window.location.assign("/api/auth/google?role=kasir");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/auth/demo-google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "kasir" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error?.message ?? "Gagal masuk menggunakan Google.");
        return;
      }
      window.location.assign("/pos");
    } catch {
      setError("Koneksi bermasalah.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="pos-root pos-login">
      <form
        className="pos-lc kk-glass"
        onSubmit={handlePasswordSubmit}
        noValidate
      >
        <span className="pos-logo">
          <svg aria-hidden="true">
            <use href="#cup" />
          </svg>
        </span>
        <h1>Masuk POS Kopi Kami</h1>
        <small style={{ color: "var(--mu)" }}>
          Masuk menggunakan akun staf Kasir atau Barista.
        </small>

        <label className="pos-f">
          Email
          <input
            className="kk-input"
            type="email"
            autoComplete="username"
            placeholder="rina@kopikami.id"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>

        <label className="pos-f">
          Password
          <input
            className="kk-input"
            type="password"
            autoComplete="current-password"
            placeholder="Masukkan password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {error && (
          <p
            style={{ color: "var(--late)", fontSize: "14px", margin: "8px 0 0" }}
            role="alert"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          className="pos-btn pri pos-full"
          disabled={loading}
        >
          {loading ? "Memeriksa…" : "Masuk"}
        </button>

        <div className="pos-div">
          <span>atau</span>
        </div>

        <button
          type="button"
          className="pos-google-btn"
          style={{ marginTop: 0 }}
          disabled={loading}
          onClick={handleGoogleLogin}
        >
          <GoogleIcon />
          <span>Masuk menggunakan Google</span>
        </button>
      </form>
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
