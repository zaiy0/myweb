"use client";

import { fmtDec, fmtRp } from "@/components/web-admin/adminFormatters";
import { unwrapApiData } from "@/lib/apiClient";
import type { AdminDashboardResponse } from "@/types/api";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

export function AdminDashboardView({
  initialData,
}: {
  initialData: AdminDashboardResponse;
}) {
  const [data, setData] = useState<AdminDashboardResponse>(initialData);

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/dashboard", { cache: "no-store" });
      if (res.ok) {
        setData(unwrapApiData<AdminDashboardResponse>(await res.json()));
      }
    } catch {
      // ignore transient network error
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") reload();
    }, 15_000);
    return () => clearInterval(timer);
  }, [reload]);

  const maxRev = Math.max(...data.sales_7_days.map((d) => d.revenue), 1);

  return (
    <div>
      <div className="adm-kpis">
        <div className="adm-kpi">
          <i style={{ background: "var(--ac)" }} />
          <span>Total omzet hari ini</span>
          <b>{fmtRp(data.today_revenue)}</b>
          <small>dari transaksi berstatus Paid</small>
        </div>

        <div className="adm-kpi">
          <i style={{ background: "#2e9e5b" }} />
          <span>Keuntungan bersih</span>
          <b>{fmtRp(data.today_net_profit)}</b>
          <small>
            omzet − HPP · margin{" "}
            {data.today_margin_pct.toFixed(1).replace(".", ",")}%
          </small>
        </div>

        <div className="adm-kpi">
          <i style={{ background: "#3b7fc4" }} />
          <span>Jumlah transaksi</span>
          <b>{data.today_transactions}</b>
          <small>nota hari ini</small>
        </div>

        <div className="adm-kpi">
          <i style={{ background: "var(--or)" }} />
          <span>Menu terlaris hari ini</span>
          <b>{data.top_menu ? data.top_menu.name : "-"}</b>
          <small>
            {data.top_menu
              ? `${data.top_menu.qty} porsi terjual`
              : "belum ada penjualan"}
          </small>
        </div>
      </div>

      <div className="adm-g2">
        <section className="adm-p2">
          <h2>Penjualan 7 hari terakhir</h2>
          <div className="adm-bars" role="img" aria-label="Grafik batang penjualan 7 hari">
            {data.sales_7_days.map((d) => {
              const jtLabel = d.revenue
                ? `${(Math.round(d.revenue / 1e5) / 10).toLocaleString("id-ID")}jt`
                : "0";
              return (
                <div key={d.date}>
                  <em>{jtLabel}</em>
                  <i
                    style={{
                      height: `${Math.max(2, (d.revenue / maxRev) * 100)}%`,
                    }}
                    title={fmtRp(d.revenue)}
                  />
                  <span>{d.label}</span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="adm-p2">
          <h2>
            Peringatan stok{" "}
            {data.low_stock.length > 0 && (
              <span className="adm-pill out">{data.low_stock.length}</span>
            )}
          </h2>

          {data.low_stock.length === 0 ? (
            <p className="adm-empty">Semua stok di atas batas minimum.</p>
          ) : (
            <>
              <div className="adm-lst">
                {data.low_stock.map((i) => {
                  const pct = Math.max(
                    2,
                    Math.min(100, (i.current_stock / Math.max(i.min_stock, 1)) * 100),
                  );
                  return (
                    <div key={i.id}>
                      <div className="adm-li">
                        <b>{i.name}</b>
                        <span
                          className={`adm-pill ${i.current_stock <= 0 ? "out" : "wait"}`}
                        >
                          {i.current_stock <= 0 ? "Habis" : "Menipis"}
                        </span>
                      </div>
                      <small>
                        Sisa {fmtDec(i.current_stock)} {i.unit} · minimum{" "}
                        {fmtDec(i.min_stock)}
                      </small>
                      <div className="adm-meter">
                        <i
                          style={{
                            width: `${pct}%`,
                            background:
                              i.current_stock <= 0 ? "#B3261E" : "#e0a02f",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
              <Link
                href="/admin/inventory"
                className="adm-btn out sm"
                style={{ marginTop: "12px" }}
              >
                Buka inventori
              </Link>
            </>
          )}
        </section>
      </div>

      {data.pending_waste_count > 0 && (
        <div className="adm-alert">
          <b>{data.pending_waste_count} laporan waste</b> menunggu persetujuan di{" "}
          <Link href="/admin/inventory" style={{ fontWeight: 700 }}>
            Inventori
          </Link>
          .
        </div>
      )}
    </div>
  );
}
