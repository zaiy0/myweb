"use client";

import { useEffect, useState, type FormEvent } from "react";

const ERROR_MESSAGES: Record<string, string> = {
  oauth_cancelled: "Login Google dibatalkan.",
  invalid_state: "Sesi login kedaluwarsa. Coba lagi.",
  token_exchange_failed: "Gagal menukar token Google. Cek Client ID & Secret.",
  userinfo_failed: "Gagal membaca profil Google.",
  google_not_configured: "GOOGLE_CLIENT_ID belum diatur di .env.",
  email_not_authorized:
    "Email Google kamu tidak terdaftar sebagai Owner / Head Barista.",
  oauth_error: "Terjadi kendala saat menghubungkan ke Google.",
};

export function AdminLogin({ googleConfigured }: { googleConfigured: boolean }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const code = new URLSearchParams(window.location.search).get("error");
    if (code) {
      setError(ERROR_MESSAGES[code] ?? "Login gagal.");
    }
  }, []);

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error?.message ?? "Email atau password salah.");
        return;
      }
      window.location.assign("/admin/dashboard");
    } catch {
      setError("Koneksi bermasalah. Coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleLogin = async () => {
    if (googleConfigured) {
      window.location.assign("/api/auth/google?role=owner");
      return;
    }
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/demo-google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "owner" }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error?.message ?? "Gagal masuk dengan Google.");
        return;
      }
      window.location.assign("/admin/dashboard");
    } catch {
      setError("Koneksi bermasalah. Coba lagi.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-root adm-login">
      <form
        className="adm-lc adm-glass"
        onSubmit={handlePasswordSubmit}
        noValidate
      >
        <span className="adm-logo">
          <svg aria-hidden="true">
            <use href="#cup" />
          </svg>
        </span>
        <h1>Admin Kopi Kami</h1>
        <small>Control Center untuk Owner dan Manager (Head Barista).</small>

        <label className="adm-f">
          Email
          <input
            className="adm-fi"
            type="email"
            autoComplete="username"
            placeholder="owner@kopikami.id"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>

        <label className="adm-f">
          Password
          <input
            className="adm-fi"
            type="password"
            autoComplete="current-password"
            placeholder="Masukkan password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        <p className="adm-err" role="alert">
          {error}
        </p>

        <button
          className="adm-btn pri adm-full"
          type="submit"
          disabled={busy}
          style={{ marginTop: "4px" }}
        >
          {busy ? "Memeriksa…" : "Masuk"}
        </button>

        <div className="adm-div">
          <span>atau</span>
        </div>

        <button
          type="button"
          className="adm-google-btn"
          disabled={busy}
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
