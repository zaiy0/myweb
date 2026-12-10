"use client";

import { AdminModal } from "@/components/web-admin/AdminModalDialog";
import { fmtRp } from "@/components/web-admin/adminFormatters";
import { unwrapApiData } from "@/lib/apiClient";
import type { AdminProductRecord, AdminPromoRecord } from "@/types/api";
import Link from "next/link";
import { useState } from "react";

export function PromoManager({
  initialPromos,
  initialPromoProducts,
}: {
  initialPromos: AdminPromoRecord[];
  initialPromoProducts: AdminProductRecord[];
}) {
  const [promos, setPromos] = useState(initialPromos);
  const [promoProducts, setPromoProducts] = useState(initialPromoProducts);
  const [editing, setEditing] = useState<AdminPromoRecord | "new" | null>(null);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED">(
    "PERCENT",
  );
  const [valueRaw, setValueRaw] = useState("");
  const [isActive, setIsActive] = useState(true);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState("");

  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 3400);
  };

  const reload = async () => {
    const res = await fetch("/api/admin/promos", { cache: "no-store" });
    if (res.ok) {
      const data = unwrapApiData<{
        promos: AdminPromoRecord[];
        promo_products: AdminProductRecord[];
      }>(await res.json());
      setPromos(data.promos);
      setPromoProducts(data.promo_products);
    }
  };

  const openForm = (p: AdminPromoRecord | "new") => {
    if (p === "new") {
      setCode("");
      setDiscountType("PERCENT");
      setValueRaw("10");
      setIsActive(true);
    } else {
      setCode(p.code);
      setDiscountType(p.discount_type);
      setValueRaw(String(p.value));
      setIsActive(p.is_active);
    }
    setEditing(p);
  };

  const handleSave = async () => {
    const isEdit = editing !== "new" && editing !== null;
    const val = parseInt(valueRaw.replace(/\D/g, ""), 10);
    if (!code.trim() || !val || val <= 0) {
      showToast("Isi kode promo dan nilai diskon yang valid.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/promos", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? { id: editing.id } : {}),
          code: code.trim().toUpperCase(),
          discount_type: discountType,
          value: val,
          is_active: isActive,
        }),
      });
      const raw = await res.json();
      if (!res.ok) {
        showToast(raw.error?.message ?? "Gagal menyimpan promo.");
        return;
      }
      setEditing(null);
      showToast("Kode promo disimpan.");
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const activeCount = promos.filter((p) => p.is_active).length;

  return (
    <div>
      <div className="adm-kpis">
        <div className="adm-kpi">
          <i style={{ background: "var(--ac)" }} />
          <span>Kode promo aktif</span>
          <b>{activeCount}</b>
          <small>dari {promos.length} kode promo</small>
        </div>
        <div className="adm-kpi">
          <i style={{ background: "var(--or)" }} />
          <span>Menu promo aktif</span>
          <b>{promoProducts.length} menu</b>
          <small>diatur melalui Menu dan HPP</small>
        </div>
      </div>

      <div className="adm-tb">
        <small>
          Kelola kode voucher untuk Web Pembeli dan pantau menu dengan potongan
          harga aktif.
        </small>
        <div className="adm-acts">
          <button
            type="button"
            className="adm-btn warn"
            onClick={() => openForm("new")}
          >
            Tambah kode promo
          </button>
        </div>
      </div>

      <section className="adm-p2">
        <h2>Daftar Kode Promo</h2>
        <div className="adm-tw">
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Tipe</th>
                <th className="r">Nilai Diskon</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {promos.map((p) => (
                <tr key={p.id}>
                  <td>
                    <b>{p.code}</b>
                  </td>
                  <td>{p.discount_type === "PERCENT" ? "Persentase" : "Potongan Tetap"}</td>
                  <td className="r">
                    {p.discount_type === "PERCENT" ? `${p.value}%` : fmtRp(p.value)}
                  </td>
                  <td>
                    <span className={`adm-pill ${p.is_active ? "ok" : "n"}`}>
                      {p.is_active ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="adm-btn out sm"
                      onClick={() => openForm(p)}
                    >
                      Ubah
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="adm-p2">
        <div className="adm-tb" style={{ marginBottom: "8px" }}>
          <h2 style={{ margin: 0 }}>Menu Sedang Promo</h2>
          <Link href="/admin/products" className="adm-btn out sm">
            Atur di Menu dan HPP
          </Link>
        </div>
        {promoProducts.length === 0 ? (
          <p className="adm-empty">Belum ada menu yang ditandai promo.</p>
        ) : (
          <div className="adm-tw">
            <table>
              <thead>
                <tr>
                  <th>Menu</th>
                  <th>Kategori</th>
                  <th className="r">Harga Normal</th>
                  <th className="r">Diskon</th>
                </tr>
              </thead>
              <tbody>
                {promoProducts.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <b>{p.name}</b>
                    </td>
                    <td>{p.category}</td>
                    <td className="r">{fmtRp(p.price)}</td>
                    <td className="r">
                      <span className="adm-pill wait">{p.discount_percent}%</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {editing !== null && (
        <AdminModal onClose={() => setEditing(null)}>
          <h2>
            {editing === "new" ? "Tambah Kode Promo" : `Ubah ${editing.code}`}
          </h2>
          <div className="adm-fg">
            <label className="adm-f">
              Kode promo
              <input
                className="adm-fi"
                placeholder="Contoh: KOPI15"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
              />
            </label>
            <label className="adm-f">
              Tipe diskon
              <select
                className="adm-fi"
                value={discountType}
                onChange={(e) =>
                  setDiscountType(e.target.value as "PERCENT" | "FIXED")
                }
              >
                <option value="PERCENT">Persentase (%)</option>
                <option value="FIXED">Potongan Tetap (Rp)</option>
              </select>
            </label>
            <label className="adm-f">
              Nilai ({discountType === "PERCENT" ? "%" : "Rp"})
              <input
                className="adm-fi"
                inputMode="numeric"
                value={valueRaw}
                onChange={(e) => setValueRaw(e.target.value.replace(/\D/g, ""))}
              />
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
          </div>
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
