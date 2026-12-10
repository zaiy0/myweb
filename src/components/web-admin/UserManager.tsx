"use client";

import { AdminModal } from "@/components/web-admin/AdminModalDialog";
import { ROLE_LABEL } from "@/components/web-admin/adminFormatters";
import { unwrapApiData } from "@/lib/apiClient";
import type { AdminRole, AdminUserPublic } from "@/types/api";
import { useState } from "react";

export function AdminUsersView({
  initialUsers,
}: {
  initialUsers: AdminUserPublic[];
}) {
  const [users, setUsers] = useState(initialUsers);
  const [editing, setEditing] = useState<AdminUserPublic | "new" | null>(null);
  const [toast, setToast] = useState("");
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AdminRole>("head_barista");
  const [isActive, setIsActive] = useState(true);
  const [password, setPassword] = useState("");
  const [pin, setPin] = useState("");

  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 3400);
  };

  const reload = async () => {
    const res = await fetch("/api/admin/users", { cache: "no-store" });
    if (res.ok) {
      const data = unwrapApiData<{ users: AdminUserPublic[] }>(await res.json());
      setUsers(data.users);
    }
  };

  const openForm = (u: AdminUserPublic | "new") => {
    if (u === "new") {
      setName("");
      setEmail("");
      setRole("head_barista");
      setIsActive(true);
      setPassword("");
      setPin("");
    } else {
      setName(u.name);
      setEmail(u.email);
      setRole(u.role);
      setIsActive(u.is_active);
      setPassword("");
      setPin("");
    }
    setEditing(u);
  };

  const handleSave = async () => {
    const isEdit = editing !== "new" && editing !== null;
    setBusy(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? { id: editing.id } : {}),
          name: name.trim(),
          email: email.trim().toLowerCase(),
          role,
          is_active: isActive,
          ...(password ? { password } : {}),
          ...(pin ? { pin } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error?.message ?? "Gagal menyimpan staf.");
        return;
      }
      setEditing(null);
      showToast("Staf disimpan.");
      await reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="adm-tb">
        <small>
          PIN 6 digit dipakai Head Barista untuk menyetujui pembatalan transaksi
          (void) di layar Kasir.
        </small>
        <div className="adm-acts">
          <button
            type="button"
            className="adm-btn warn"
            onClick={() => openForm("new")}
          >
            Tambah staf
          </button>
        </div>
      </div>

      <section className="adm-p2">
        <h2>Akun Web Admin (Owner &amp; Head Barista)</h2>
        <div className="adm-tw">
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td>
                    <div className="adm-who">
                      <span className="adm-av">
                        {u.name.charAt(0).toUpperCase()}
                      </span>
                      <b>{u.name}</b>
                    </div>
                  </td>
                  <td>{u.email}</td>
                  <td>
                    <span className="adm-pill n">{ROLE_LABEL[u.role]}</span>
                  </td>
                  <td>
                    <span className={`adm-pill ${u.is_active ? "ok" : "out"}`}>
                      {u.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="adm-btn out sm"
                      onClick={() => openForm(u)}
                    >
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="adm-p2">
        <h2>Matriks Hak Akses &amp; Modul</h2>
        <div className="adm-tw">
          <table>
            <thead>
              <tr>
                <th>Modul</th>
                <th>Owner</th>
                <th>Head Barista</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Ringkasan & Laba/Rugi", true, true],
                ["Menu dan HPP", true, true],
                ["Stock & Waste", true, true],
                ["Tutup Kasir (Audit Blind Close)", true, true],
                ["Promo & Voucher", true, true],
                ["Otorisasi PIN 6 Digit (Void POS)", true, true],
                ["Akses dan modul (Kelola Akun)", true, false],
              ].map(([modul, ownerOk, headOk]) => (
                <tr key={String(modul)}>
                  <td>
                    <b>{modul}</b>
                  </td>
                  <td>
                    <span className={`adm-pill ${ownerOk ? "ok" : "n"}`}>
                      {ownerOk ? "Diizinkan" : "Tidak"}
                    </span>
                  </td>
                  <td>
                    <span className={`adm-pill ${headOk ? "ok" : "n"}`}>
                      {headOk ? "Diizinkan" : "Khusus Owner"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {editing !== null && (
        <AdminModal onClose={() => setEditing(null)}>
          <h2>{editing === "new" ? "Tambah staf" : "Edit staf"}</h2>
          <div className="adm-two">
            <label className="adm-f">
              Nama
              <input
                className="adm-fi"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="adm-f">
              Email
              <input
                className="adm-fi"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>
            <label className="adm-f">
              Role
              <select
                className="adm-fi"
                value={role}
                onChange={(e) => setRole(e.target.value as AdminRole)}
              >
                <option value="owner">Owner</option>
                <option value="head_barista">Head Barista</option>
              </select>
            </label>
            <label className="adm-f">
              Status
              <select
                className="adm-fi"
                value={isActive ? "1" : "0"}
                onChange={(e) => setIsActive(e.target.value === "1")}
              >
                <option value="1">Aktif</option>
                <option value="0">Nonaktif</option>
              </select>
            </label>
            <label className="adm-f">
              Password login
              <input
                className="adm-fi"
                type="password"
                autoComplete="new-password"
                placeholder={
                  editing === "new"
                    ? "Minimal 6 karakter"
                    : "Kosongkan jika tidak diubah"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <label className="adm-f">
              PIN otorisasi (6 digit)
              <div style={{ display: "flex", gap: "8px", marginTop: "6px" }}>
                <input
                  className="adm-fi"
                  inputMode="numeric"
                  maxLength={6}
                  style={{ margin: 0 }}
                  placeholder={
                    editing === "new"
                      ? "6 digit angka"
                      : "Kosongkan jika tidak diubah"
                  }
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
                />
                <button
                  type="button"
                  className="adm-btn out"
                  title="Reset PIN acak"
                  onClick={() =>
                    setPin(String(Math.floor(Math.random() * 900_000) + 100_000))
                  }
                >
                  Acak
                </button>
              </div>
            </label>
          </div>
          <p className="adm-info">
            Password dan PIN di-hash di server (scrypt + salt acak) dan tidak
            pernah dikirim kembali ke browser.
          </p>
          <button
            type="button"
            className="adm-btn pri adm-full"
            disabled={busy}
            onClick={handleSave}
          >
            {busy ? "Menyimpan…" : "Simpan"}
          </button>
        </AdminModal>
      )}

      {toast && (
        <div className="adm-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
