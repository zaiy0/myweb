"use client";

import { AdminModal } from "@/components/web-admin/AdminModalDialog";
import {
  fmtRp,
  parseDecimal,
  parseMoney,
} from "@/components/web-admin/adminFormatters";
import { unwrapApiData } from "@/lib/apiClient";
import type {
  AdminIngredientRecord,
  AdminProductRecord,
} from "@/types/api";
import { useState, type ChangeEvent } from "react";

interface RecipeDraftRow {
  ingredient_id: string;
  qty: string;
}

function effPrice(p: Pick<AdminProductRecord, "price" | "is_promo" | "discount_percent">) {
  if (!p.is_promo) return p.price;
  return Math.round((p.price * (1 - p.discount_percent / 100)) / 100) * 100;
}

export function AdminProductsView({
  initialProducts,
  initialIngredients,
}: {
  initialProducts: AdminProductRecord[];
  initialIngredients: AdminIngredientRecord[];
}) {
  const [products, setProducts] = useState(initialProducts);
  const [ingredients] = useState(initialIngredients);
  const [toast, setToast] = useState("");
  const [editing, setEditing] = useState<AdminProductRecord | "new" | null>(null);
  const [deleting, setDeleting] = useState<AdminProductRecord | null>(null);

  // Form states
  const [name, setName] = useState("");
  const [category, setCategory] = useState("Kopi");
  const [priceRaw, setPriceRaw] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isAvailable, setIsAvailable] = useState(true);
  const [isPromo, setIsPromo] = useState(false);
  const [discountRaw, setDiscountRaw] = useState("10");
  const [recipeRows, setRecipeRows] = useState<RecipeDraftRow[]>([]);
  const [busy, setBusy] = useState(false);

  const showToast = (m: string) => {
    setToast(m);
    setTimeout(() => setToast(""), 3400);
  };

  const reload = async () => {
    const res = await fetch("/api/admin/products", { cache: "no-store" });
    if (res.ok) {
      const data = unwrapApiData<{ products: AdminProductRecord[] }>(
        await res.json(),
      );
      setProducts(data.products);
    }
  };

  const openForm = (p: AdminProductRecord | "new") => {
    if (p === "new") {
      setName("");
      setCategory("Kopi");
      setPriceRaw("");
      setPhotoUrl("");
      setIsBestSeller(false);
      setIsAvailable(true);
      setIsPromo(false);
      setDiscountRaw("10");
      setRecipeRows([]);
    } else {
      setName(p.name);
      setCategory(p.category);
      setPriceRaw(String(p.price));
      setPhotoUrl(p.photo_url || "");
      setIsBestSeller(p.is_best_seller);
      setIsAvailable(p.is_available);
      setIsPromo(p.is_promo);
      setDiscountRaw(String(p.discount_percent || 10));
      setRecipeRows(
        p.recipe.map((r) => ({ ingredient_id: r.ingredient_id, qty: String(r.qty) })),
      );
    }
    setEditing(p);
  };

  const handlePhoto = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 240 / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        canvas.getContext("2d")?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setPhotoUrl(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const computedHpp = recipeRows.reduce((acc, row) => {
    const ing = ingredients.find((i) => i.id === row.ingredient_id);
    const q = parseDecimal(row.qty);
    return acc + (q > 0 && ing ? q * ing.cost_per_unit : 0);
  }, 0);
  const priceNum = parseMoney(priceRaw);
  const discNum = isPromo ? parseDecimal(discountRaw) : 0;
  const effNum = priceNum * (1 - discNum / 100);

  const handleSave = async () => {
    const trimmedName = name.trim();
    if (!trimmedName || priceNum <= 0) {
      showToast("Nama dan harga wajib diisi.");
      return;
    }
    if (isPromo && (discNum <= 0 || discNum >= 100)) {
      showToast("Diskon harus antara 1% dan 99%.");
      return;
    }

    // Gabungkan bahan duplikat pada resep
    const recMap = new Map<string, number>();
    for (const r of recipeRows) {
      const q = parseDecimal(r.qty);
      if (q > 0) recMap.set(r.ingredient_id, (recMap.get(r.ingredient_id) ?? 0) + q);
    }
    const recipe = [...recMap.entries()].map(([ingredient_id, qty]) => ({
      ingredient_id,
      qty,
    }));

    setBusy(true);
    try {
      const isEdit = editing !== "new" && editing !== null;
      const res = await fetch("/api/admin/products", {
        method: isEdit ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(isEdit ? { id: editing.id } : {}),
          name: trimmedName,
          category: category.trim() || "Lainnya",
          price: priceNum,
          photo_url: photoUrl,
          is_best_seller: isBestSeller,
          is_available: isAvailable,
          is_promo: isPromo,
          discount_percent: isPromo ? discNum : 0,
          recipe,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error?.message ?? "Gagal menyimpan menu.");
        return;
      }
      setEditing(null);
      showToast(`Menu disimpan. HPP: ${fmtRp(data.product.cost_price)}`);
      await reload();
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (p: AdminProductRecord) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/products?id=${encodeURIComponent(p.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        showToast("Gagal menghapus menu.");
        return;
      }
      setDeleting(null);
      showToast("Menu dihapus (soft delete). Data transaksi lama tetap utuh.");
      await reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="adm-tb">
        <small>
          {products.length} menu aktif. Menu yang dihapus disembunyikan (soft
          delete) agar laporan transaksi lama tidak error.
        </small>
        <div className="adm-acts">
          <button
            type="button"
            className="adm-btn warn"
            onClick={() => openForm("new")}
          >
            Tambah menu
          </button>
        </div>
      </div>

      <div className="adm-p2">
        <div className="adm-tw">
          <table>
            <thead>
              <tr>
                <th>Menu</th>
                <th>Kategori</th>
                <th className="r">Harga jual</th>
                <th className="r">Modal (HPP)</th>
                <th>Status promo</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {products.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <p className="adm-empty">Belum ada menu.</p>
                  </td>
                </tr>
              ) : (
                products.map((p) => {
                  const ep = effPrice(p);
                  const margin = ep > 0 ? ((ep - p.cost_price) / ep) * 100 : 0;
                  return (
                    <tr key={p.id}>
                      <td>
                        <div className="adm-who">
                          {p.photo_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img className="adm-thumb" src={p.photo_url} alt="" />
                          ) : (
                            <span className="adm-thumb" aria-hidden="true">
                              ☕
                            </span>
                          )}
                          <div>
                            <b>{p.name}</b>
                            {p.is_best_seller && (
                              <span className="adm-pill bs" style={{ marginRight: 4 }}>
                                Best Seller
                              </span>
                            )}
                            {!p.is_available && (
                              <span className="adm-pill out">Sold Out</span>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>{p.category}</td>
                      <td className="r">
                        {p.is_promo ? (
                          <>
                            <s style={{ color: "var(--mu)" }}>{fmtRp(p.price)}</s>
                            <br />
                            <b>{fmtRp(ep)}</b>
                          </>
                        ) : (
                          fmtRp(p.price)
                        )}
                      </td>
                      <td className="r">
                        {fmtRp(p.cost_price)}
                        <br />
                        <small>margin {margin.toFixed(0)}%</small>
                      </td>
                      <td>
                        {p.is_promo ? (
                          <span className="adm-pill ok">
                            Diskon {p.discount_percent}%
                          </span>
                        ) : (
                          <span className="adm-pill n">Tidak ada</span>
                        )}
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <button
                          type="button"
                          className="adm-btn out sm"
                          onClick={() => openForm(p)}
                        >
                          Edit
                        </button>{" "}
                        <button
                          type="button"
                          className="adm-btn dng sm"
                          onClick={() => setDeleting(p)}
                        >
                          Hapus
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editing !== null && (
        <AdminModal wide onClose={() => setEditing(null)}>
          <h2>{editing === "new" ? "Tambah menu" : "Edit menu"}</h2>

          <div className="adm-two">
            <label className="adm-f">
              Nama menu
              <input
                className="adm-fi"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <label className="adm-f">
              Kategori
              <input
                className="adm-fi"
                list="adm-cats"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              />
              <datalist id="adm-cats">
                <option value="Kopi" />
                <option value="Non-kopi" />
                <option value="Makanan" />
              </datalist>
            </label>
            <label className="adm-f">
              Harga jual (Rp)
              <input
                className="adm-fi"
                inputMode="numeric"
                value={priceRaw}
                onChange={(e) => setPriceRaw(e.target.value)}
              />
            </label>
            <div className="adm-f">
              Foto menu
              <div className="adm-photo">
                {photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="adm-thumb" src={photoUrl} alt="" />
                ) : (
                  <span className="adm-thumb">☕</span>
                )}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhoto}
                  style={{ maxWidth: "160px" }}
                />
              </div>
            </div>
          </div>

          <h3>Label dan promo</h3>
          <label className="adm-sw">
            <span>
              <b>Best Seller</b>
              <small>Label muncul di layar Kasir</small>
            </span>
            <input
              type="checkbox"
              checked={isBestSeller}
              onChange={(e) => setIsBestSeller(e.target.checked)}
            />
          </label>
          <label className="adm-sw">
            <span>
              <b>Tersedia</b>
              <small>Matikan = Sold Out, terkunci di Kasir</small>
            </span>
            <input
              type="checkbox"
              checked={isAvailable}
              onChange={(e) => setIsAvailable(e.target.checked)}
            />
          </label>
          <label className="adm-sw">
            <span>
              <b>Promo diskon</b>
              <small>Harga di Kasir otomatis terpotong</small>
            </span>
            <input
              type="checkbox"
              checked={isPromo}
              onChange={(e) => setIsPromo(e.target.checked)}
            />
          </label>

          {isPromo && (
            <label className="adm-f">
              Diskon (%)
              <input
                className="adm-fi"
                inputMode="numeric"
                value={discountRaw}
                onChange={(e) => setDiscountRaw(e.target.value)}
              />
            </label>
          )}

          <h3>Resep per 1 porsi</h3>
          <div>
            {recipeRows.map((row, idx) => {
              const ing = ingredients.find((i) => i.id === row.ingredient_id);
              return (
                <div className="adm-rrow" key={idx}>
                  <select
                    className="adm-fi"
                    value={row.ingredient_id}
                    onChange={(e) =>
                      setRecipeRows((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, ingredient_id: e.target.value } : r,
                        ),
                      )
                    }
                  >
                    {ingredients.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.name}
                      </option>
                    ))}
                  </select>
                  <input
                    className="adm-fi"
                    inputMode="decimal"
                    value={row.qty}
                    aria-label="Takaran"
                    onChange={(e) =>
                      setRecipeRows((prev) =>
                        prev.map((r, i) =>
                          i === idx ? { ...r, qty: e.target.value } : r,
                        ),
                      )
                    }
                  />
                  <span className="ru">{ing?.unit ?? ""}</span>
                  <button
                    type="button"
                    className="adm-btn out sm"
                    aria-label="Hapus bahan"
                    onClick={() =>
                      setRecipeRows((prev) => prev.filter((_, i) => i !== idx))
                    }
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>

          <button
            type="button"
            className="adm-btn out sm"
            style={{ marginTop: "10px" }}
            onClick={() =>
              setRecipeRows((prev) => [
                ...prev,
                { ingredient_id: ingredients[0]?.id ?? "", qty: "0" },
              ])
            }
          >
            + Tambah bahan
          </button>

          <p className="adm-info">
            Modal otomatis (HPP): <b>{fmtRp(computedHpp)}</b> per porsi
            {priceNum > 0 && effNum > 0 && (
              <>
                {" "}
                · harga efektif <b>{fmtRp(effNum)}</b> · margin{" "}
                <b>{(((effNum - computedHpp) / effNum) * 100).toFixed(1).replace(".", ",")}%</b>
              </>
            )}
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

      {deleting && (
        <AdminModal onClose={() => setDeleting(null)}>
          <h2>Hapus menu?</h2>
          <p className="adm-info">
            <b>{deleting.name}</b> akan disembunyikan dari katalog dan layar
            Kasir. Data penjualan lama tetap utuh (soft delete).
          </p>
          <div style={{ display: "flex", gap: "8px", marginTop: "14px" }}>
            <button
              type="button"
              className="adm-btn dng"
              disabled={busy}
              onClick={() => handleDelete(deleting)}
            >
              Ya, hapus
            </button>
            <button
              type="button"
              className="adm-btn out"
              onClick={() => setDeleting(null)}
            >
              Batal
            </button>
          </div>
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
