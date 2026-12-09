"use client";

import { AdminModal } from "@/components/web-admin/AdminModalDialog";
import {
  fmtDateTime,
  fmtDec,
  fmtRp,
  parseDecimal,
  parseMoney,
} from "@/components/web-admin/adminFormatters";
import { unwrapApiData } from "@/lib/apiClient";
import type {
  AdminIngredientRecord,
  AdminWasteRecord,
} from "@/types/api";
import { useState } from "react";

type WasteWithIng = AdminWasteRecord & { ingredient_name: string; unit: string };

export function AdminInventoryView({
  initialIngredients,
  initialWaste,
}: {
  initialIngredients: AdminIngredientRecord[];
  initialWaste: WasteWithIng[];
}) {
  const [ingredients, setIngredients] = useState(initialIngredients);
  const [waste, setWaste] = useState(initialWaste);
  const [toast, setToast] = useState("");
  const [modal, setModal] = useState<
    | { type: "none" }
    | { type: "restock" }
    | { type: "waste" }
    | { type: "ing"; ing: AdminIngredientRecord | null }
  >({ type: "none" });
  const [busy, setBusy] = useState(false);

  // Restock / waste states
  const [selectedIng, setSelectedIng] = useState(initialIngredients[0]?.id ?? "");
  const [qtyRaw, setQtyRaw] = useState("");
  const [totalPriceRaw, setTotalPriceRaw] = useState("");
  const [reason, setReason] = useState("");

  // Ingredient add/edit states
  const [ingName, setIngName] = useState("");
  const [ingUnit, setIngUnit] = useState("gram");
  const [ingCostRaw, setIngCostRaw] = useState("");
  const [ingMinRaw, setIngMinRaw] = useState("");
  const [ingStockRaw, setIngStockRaw] = useState("0");

  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 3400);
  };

  const reload = async () => {
    const res = await fetch("/api/admin/ingredients", { cache: "no-store" });
    if (res.ok) {
      const data = unwrapApiData<{
        ingredients: AdminIngredientRecord[];
        waste: WasteWithIng[];
      }>(await res.json());
      setIngredients(data.ingredients);
      setWaste(data.waste);
    }
  };

  const openIngForm = (ing: AdminIngredientRecord | null) => {
    setIngName(ing?.name ?? "");
    setIngUnit(ing?.unit ?? "gram");
    setIngCostRaw(ing ? String(ing.cost_per_unit) : "");
    setIngMinRaw(ing ? String(ing.min_stock) : "");
    setIngStockRaw(ing ? String(ing.current_stock) : "0");
    setModal({ type: "ing", ing });
  };

  const handleRestock = async () => {
    const qty = parseDecimal(qtyRaw);
    if (qty <= 0) {
      showToast("Jumlah wajib diisi.");
      return;
    }
    const totalPrice = parseMoney(totalPriceRaw);
    setBusy(true);
    try {
      const res = await fetch("/api/admin/ingredients/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ingredient_id: selectedIng,
          type: "restock",
          qty,
          ...(totalPrice > 0 ? { total_price: totalPrice } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error?.message ?? "Gagal menambah stok.");
        return;
      }
      setModal({ type: "none" });
      showToast(
        `Stok ${data.ingredient.name} +${fmtDec(qty)} ${data.ingredient.unit}` +
          (data.recalculated_products
            ? ` · HPP ${data.recalculated_products} menu diperbarui`
            : ""),
      );
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const handleWaste = async () => {
    const qty = parseDecimal(qtyRaw);
    if (qty <= 0) {
      showToast("Jumlah wajib diisi.");
      return;
    }
    if (!reason.trim()) {
      showToast("Alasan wajib diisi.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/ingredients/adjust", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ingredient_id: selectedIng,
          type: "waste",
          qty,
          reason: reason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error?.message ?? "Gagal mencatat waste.");
        return;
      }
      setModal({ type: "none" });
      showToast("Waste tercatat, stok dikurangi.");
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveIng = async (ing: AdminIngredientRecord | null) => {
    if (!ingName.trim() || !ingUnit.trim()) {
      showToast("Nama dan satuan wajib diisi.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/admin/ingredients", {
        method: ing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(ing ? { id: ing.id } : {}),
          name: ingName.trim(),
          unit: ingUnit.trim(),
          cost_per_unit: parseDecimal(ingCostRaw),
          min_stock: parseDecimal(ingMinRaw),
          ...(!ing ? { current_stock: parseDecimal(ingStockRaw) } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error?.message ?? "Gagal menyimpan bahan.");
        return;
      }
      setModal({ type: "none" });
      showToast(
        "Bahan disimpan." +
          (data.recalculated_products
            ? ` HPP ${data.recalculated_products} menu dihitung ulang.`
            : ""),
      );
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const handleReviewWaste = async (id: string, status: "approved" | "rejected") => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/ingredients/adjust/${encodeURIComponent(id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        showToast("Gagal memproses laporan waste.");
        return;
      }
      showToast(
        status === "approved"
          ? "Waste disetujui, stok dikurangi."
          : "Waste ditolak.",
      );
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const lowStock = ingredients.filter((i) => i.current_stock <= i.min_stock);
  const pendingCount = waste.filter((w) => w.status === "pending").length;

  return (
    <div>
      {lowStock.length > 0 && (
        <div className="adm-alert">
          <b>Perlu belanja:</b> {lowStock.map((i) => i.name).join(", ")}.
        </div>
      )}

      <div className="adm-tb">
        <span />
        <div className="adm-acts">
          <button
            type="button"
            className="adm-btn pri"
            onClick={() => {
              setSelectedIng(ingredients[0]?.id ?? "");
              setQtyRaw("");
              setTotalPriceRaw("");
              setModal({ type: "restock" });
            }}
          >
            Tambah stok masuk
          </button>
          <button
            type="button"
            className="adm-btn warn"
            onClick={() => {
              setSelectedIng(ingredients[0]?.id ?? "");
              setQtyRaw("");
              setReason("");
              setModal({ type: "waste" });
            }}
          >
            Catat barang rusak
          </button>
          <button
            type="button"
            className="adm-btn out"
            onClick={() => openIngForm(null)}
          >
            Bahan baru
          </button>
        </div>
      </div>

      <section className="adm-p2">
        <h2>Bahan baku</h2>
        <div className="adm-tw">
          <table>
            <thead>
              <tr>
                <th>Bahan</th>
                <th className="r">Sisa stok</th>
                <th>Satuan</th>
                <th className="r">Harga modal / satuan</th>
                <th className="r">Minimum</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {ingredients.map((i) => (
                <tr key={i.id}>
                  <td>
                    <b>{i.name}</b>
                  </td>
                  <td className="r">{fmtDec(i.current_stock)}</td>
                  <td>{i.unit}</td>
                  <td className="r">{fmtRp(i.cost_per_unit)}</td>
                  <td className="r">{fmtDec(i.min_stock)}</td>
                  <td>
                    <span
                      className={`adm-pill ${
                        i.current_stock <= 0
                          ? "out"
                          : i.current_stock <= i.min_stock
                            ? "wait"
                            : "ok"
                      }`}
                    >
                      {i.current_stock <= 0
                        ? "Habis"
                        : i.current_stock <= i.min_stock
                          ? "Menipis"
                          : "Aman"}
                    </span>
                  </td>
                  <td>
                    <button
                      type="button"
                      className="adm-btn out sm"
                      onClick={() => openIngForm(i)}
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
        <h2>
          Laporan barang rusak (waste){" "}
          {pendingCount > 0 && (
            <span className="adm-pill wait">{pendingCount} menunggu</span>
          )}
        </h2>
        <div className="adm-tw">
          <table>
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Bahan</th>
                <th className="r">Jumlah</th>
                <th>Alasan</th>
                <th>Dilaporkan</th>
                <th>Status</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {waste.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <p className="adm-empty">Belum ada laporan waste.</p>
                  </td>
                </tr>
              ) : (
                waste.map((w) => (
                  <tr key={w.id}>
                    <td>{fmtDateTime(w.ts)}</td>
                    <td>{w.ingredient_name}</td>
                    <td className="r">
                      {fmtDec(w.qty)} {w.unit}
                    </td>
                    <td>{w.reason}</td>
                    <td>{w.reported_by}</td>
                    <td>
                      <span
                        className={`adm-pill ${
                          w.status === "approved"
                            ? "ok"
                            : w.status === "rejected"
                              ? "out"
                              : "wait"
                        }`}
                      >
                        {w.status === "approved"
                          ? "Disetujui"
                          : w.status === "rejected"
                            ? "Ditolak"
                            : "Menunggu"}
                      </span>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {w.status === "pending" && (
                        <>
                          <button
                            type="button"
                            className="adm-btn pri sm"
                            disabled={busy}
                            onClick={() => handleReviewWaste(w.id, "approved")}
                          >
                            Setujui
                          </button>{" "}
                          <button
                            type="button"
                            className="adm-btn out sm"
                            disabled={busy}
                            onClick={() => handleReviewWaste(w.id, "rejected")}
                          >
                            Tolak
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <p className="adm-info">
          Stok baru berkurang setelah waste disetujui. Waste yang dicatat
          Owner/Manager langsung disetujui.
        </p>
      </section>

      {modal.type === "restock" && (
        <AdminModal onClose={() => setModal({ type: "none" })}>
          <h2>Tambah stok masuk</h2>
          <small>Dipakai saat belanja bahan baku.</small>
          <label className="adm-f">
            Bahan
            <select
              className="adm-fi"
              value={selectedIng}
              onChange={(e) => setSelectedIng(e.target.value)}
            >
              {ingredients.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.unit})
                </option>
              ))}
            </select>
          </label>
          <div className="adm-two">
            <label className="adm-f">
              Jumlah masuk
              <input
                className="adm-fi"
                inputMode="decimal"
                value={qtyRaw}
                onChange={(e) => setQtyRaw(e.target.value)}
              />
            </label>
            <label className="adm-f">
              Total harga beli (Rp, opsional)
              <input
                className="adm-fi"
                inputMode="numeric"
                value={totalPriceRaw}
                onChange={(e) => setTotalPriceRaw(e.target.value)}
              />
            </label>
          </div>
          <p className="adm-info">
            Jika total harga diisi, harga modal per satuan dihitung rata-rata
            tertimbang dan HPP menu dihitung ulang otomatis.
          </p>
          <button
            type="button"
            className="adm-btn pri adm-full"
            disabled={busy}
            onClick={handleRestock}
          >
            {busy ? "Menyimpan…" : "Simpan"}
          </button>
        </AdminModal>
      )}

      {modal.type === "waste" && (
        <AdminModal onClose={() => setModal({ type: "none" })}>
          <h2>Catat barang rusak</h2>
          <label className="adm-f">
            Bahan
            <select
              className="adm-fi"
              value={selectedIng}
              onChange={(e) => setSelectedIng(e.target.value)}
            >
              {ingredients.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.unit})
                </option>
              ))}
            </select>
          </label>
          <label className="adm-f">
            Jumlah
            <input
              className="adm-fi"
              inputMode="decimal"
              value={qtyRaw}
              onChange={(e) => setQtyRaw(e.target.value)}
            />
          </label>
          <label className="adm-f">
            Alasan (wajib)
            <input
              className="adm-fi"
              placeholder="Tumpah, basi, kadaluarsa, ..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="adm-btn warn adm-full"
            disabled={busy}
            onClick={handleWaste}
          >
            {busy ? "Menyimpan…" : "Catat dan kurangi stok"}
          </button>
        </AdminModal>
      )}

      {modal.type === "ing" && (
        <AdminModal onClose={() => setModal({ type: "none" })}>
          <h2>{modal.ing ? "Edit bahan" : "Bahan baru"}</h2>
          <div className="adm-two">
            <label className="adm-f">
              Nama
              <input
                className="adm-fi"
                value={ingName}
                onChange={(e) => setIngName(e.target.value)}
              />
            </label>
            <label className="adm-f">
              Satuan
              <input
                className="adm-fi"
                list="adm-units"
                value={ingUnit}
                onChange={(e) => setIngUnit(e.target.value)}
              />
              <datalist id="adm-units">
                <option value="gram" />
                <option value="ml" />
                <option value="pcs" />
                <option value="lembar" />
              </datalist>
            </label>
            <label className="adm-f">
              Harga modal / satuan (Rp)
              <input
                className="adm-fi"
                inputMode="decimal"
                value={ingCostRaw}
                onChange={(e) => setIngCostRaw(e.target.value)}
              />
            </label>
            <label className="adm-f">
              Stok minimum
              <input
                className="adm-fi"
                inputMode="decimal"
                value={ingMinRaw}
                onChange={(e) => setIngMinRaw(e.target.value)}
              />
            </label>
          </div>
          {!modal.ing && (
            <label className="adm-f">
              Stok awal
              <input
                className="adm-fi"
                inputMode="decimal"
                value={ingStockRaw}
                onChange={(e) => setIngStockRaw(e.target.value)}
              />
            </label>
          )}
          <p className="adm-info">
            Mengubah harga modal akan otomatis menghitung ulang HPP semua menu
            yang memakai bahan ini.
          </p>
          <button
            type="button"
            className="adm-btn pri adm-full"
            disabled={busy}
            onClick={() => handleSaveIng(modal.ing)}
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
