"use client";

import { useStore } from "@/components/features/store/StoreProvider";
import { ProductArtwork } from "@/components/ui/Icons";
import { getProductVisual } from "@/lib/catalogFallback";
import type { ApiSchemas } from "@/types/api";
import type { CSSProperties, FormEvent } from "react";
import { useEffect, useMemo, useState } from "react";

const fmtRp = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

export function ProductSheet({
  optionGroups,
}: {
  optionGroups: ApiSchemas["OptionGroup"][];
}) {
  const { activeProduct, closeProduct } = useStore();

  useEffect(() => {
    if (!activeProduct) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeProduct();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [activeProduct, closeProduct]);

  if (!activeProduct) return null;

  return (
    <div
      className="kk-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeProduct();
      }}
    >
      <div
        className="kk-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sh-t"
      >
        <button
          className="kk-x"
          type="button"
          onClick={closeProduct}
          aria-label="Tutup"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </button>

        <ProductSheetForm
          key={activeProduct.id}
          product={activeProduct}
          optionGroups={optionGroups}
          onClose={closeProduct}
        />
      </div>
    </div>
  );
}

function ProductSheetForm({
  product,
  optionGroups,
  onClose,
}: {
  product: ApiSchemas["Product"];
  optionGroups: ApiSchemas["OptionGroup"][];
  onClose: () => void;
}) {
  const { addToCart } = useStore();
  const visual = getProductVisual(product.name);

  const groups = useMemo(() => {
    const allowed = new Set(product.option_group_ids ?? []);
    return optionGroups.filter((g) => g.id && allowed.has(g.id));
  }, [product, optionGroups]);

  const [selected, setSelected] = useState<Record<string, string[]>>(() => {
    const init: Record<string, string[]> = {};
    for (const grp of groups) {
      if (!grp.id) continue;
      if (grp.type === "single") {
        const def =
          grp.items?.find((i) => i.is_default)?.id ?? grp.items?.[0]?.id;
        init[grp.id] = def ? [def] : [];
      } else {
        init[grp.id] = [];
      }
    }
    return init;
  });

  const [note, setNote] = useState("");
  const [qty, setQty] = useState(1);

  const { unitPrice, optionItemIds, optionLabels } = useMemo(() => {
    let delta = 0;
    const ids: string[] = [];
    const labels: string[] = [];
    for (const grp of groups) {
      const picked = new Set(selected[grp.id ?? ""] ?? []);
      for (const item of grp.items ?? []) {
        if (item.id && picked.has(item.id)) {
          delta += item.price_delta ?? 0;
          ids.push(item.id);
          if (item.label) labels.push(item.label);
        }
      }
    }
    return {
      unitPrice: product.base_price + delta,
      optionItemIds: ids,
      optionLabels: labels,
    };
  }, [groups, selected, product.base_price]);

  const toggleChoice = (group: ApiSchemas["OptionGroup"], itemId: string) => {
    const gid = group.id ?? "";
    setSelected((prev) => {
      if (group.type === "single") {
        return { ...prev, [gid]: [itemId] };
      }
      const cur = prev[gid] ?? [];
      return {
        ...prev,
        [gid]: cur.includes(itemId)
          ? cur.filter((id) => id !== itemId)
          : [...cur, itemId],
      };
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    addToCart({
      productId: product.id,
      productName: product.name,
      unitPrice,
      qty,
      optionItemIds,
      optionLabels,
      note: note.trim(),
    });
    onClose();
  };

  return (
    <div className="kk-sc">
      <div className="kk-ph sh" style={{ "--h": visual.hue } as CSSProperties}>
        <ProductArtwork visual={visual} />
      </div>

      <div className="kk-in">
        <h2 id="sh-t">{product.name}</h2>
        <p className="kk-sub">{product.description}</p>

        <form onSubmit={handleSubmit} noValidate>
          {groups.map((grp) => (
            <fieldset key={grp.id} style={{ border: 0, padding: 0, margin: "20px 0 0" }}>
              <legend style={{ fontWeight: 700, padding: 0, marginBottom: "10px" }}>
                {grp.name}
                <small style={{ fontWeight: 400, color: "var(--mu)", marginLeft: "6px" }}>
                  {grp.is_required ? "wajib" : "opsional"}
                </small>
              </legend>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                {(grp.items ?? []).map((item) => {
                  const itemId = item.id ?? "";
                  const checked = (selected[grp.id ?? ""] ?? []).includes(itemId);
                  return (
                    <label key={itemId} className="kk-chip">
                      <input
                        type={grp.type === "single" ? "radio" : "checkbox"}
                        name={grp.id}
                        checked={checked}
                        onChange={() => toggleChoice(grp, itemId)}
                      />
                      <span>
                        {item.label}
                        {item.price_delta
                          ? ` +Rp${item.price_delta.toLocaleString("id-ID")}`
                          : ""}
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          ))}

          <label style={{ display: "block", fontWeight: 700, marginTop: "18px" }}>
            Catatan tambahan
            <textarea
              className="kk-input"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: es dikit, tanpa sedotan"
              style={{ resize: "vertical", minHeight: "64px" }}
            />
          </label>

          <div className="kk-row" style={{ margin: "20px 0 0" }}>
            <span style={{ fontWeight: 700 }}>Jumlah</span>
            <span className="kk-qty">
              <button
                type="button"
                aria-label="Kurangi"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
              >
                −
              </button>
              <b>{qty}</b>
              <button
                type="button"
                aria-label="Tambah"
                onClick={() => setQty((q) => Math.min(50, q + 1))}
              >
                +
              </button>
            </span>
          </div>

          <button
            className="kk-cta"
            type="submit"
            style={{ width: "100%", marginTop: "22px" }}
          >
            Tambah ke keranjang · {fmtRp(unitPrice * qty)}
          </button>
        </form>

        <button
          type="button"
          onClick={onClose}
          style={{
            background: "transparent",
            border: 0,
            color: "var(--mu)",
            textDecoration: "underline",
            padding: "10px 0",
            marginTop: "6px",
          }}
        >
          Batal
        </button>
      </div>
    </div>
  );
}
