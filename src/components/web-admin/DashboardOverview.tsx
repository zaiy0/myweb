"use client";

import { fmtDec, fmtRp } from "@/components/web-admin/adminFormatters";
import { unwrapApiData } from "@/lib/apiClient";
import type { AdminDashboardResponse } from "@/types/api";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

const CHART_COLORS = ["var(--ac)", "var(--or)", "#3b7fc4", "#e0a02f", "#7a5ca8"];

function fmtShortJt(n: number): string {
  if (n >= 1_000_000) {
    return `Rp ${(Math.round(n / 100_000) / 10).toLocaleString("id-ID")} jt`;
  }
  return fmtRp(n);
}

function fmtHM(ts: number | string): string {
  const d = new Date(ts);
  return d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
}

function RevenueCogsChart({
  points,
}: {
  points: AdminDashboardResponse["sales_14_days"];
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const w = 640;
  const h = 210;
  const padL = 52;
  const padR = 14;
  const padT = 16;
  const padB = 28;
  const innerW = w - padL - padR;
  const innerH = h - padT - padB;

  const maxVal = Math.max(
    ...points.map((p) => Math.max(p.revenue, p.cogs)),
    10_000,
  );
  const stepX = points.length > 1 ? innerW / (points.length - 1) : innerW;

  const toX = (i: number) => padL + i * stepX;
  const toY = (v: number) => padT + innerH - (v / maxVal) * innerH;

  const revCoords = points.map((p, i) => `${toX(i)},${toY(p.revenue)}`).join(" ");
  const cogsCoords = points.map((p, i) => `${toX(i)},${toY(p.cogs)}`).join(" ");
  const areaCoords =
    points.length > 0
      ? `${toX(0)},${padT + innerH} ${revCoords} ${toX(points.length - 1)},${padT + innerH}`
      : "";

  const active = hoverIdx !== null ? points[hoverIdx] : null;

  return (
    <div className="adm-chart-wrap">
      <div className="adm-chart-legend">
        <span>
          <i style={{ background: "var(--ac)" }} />
          Omzet
        </span>
        <span>
          <i style={{ background: "var(--or)" }} />
          HPP
        </span>
        {active && (
          <small className="adm-chart-tip">
            <b>{active.label}</b> · Omzet {fmtRp(active.revenue)} · HPP{" "}
            {fmtRp(active.cogs)}
          </small>
        )}
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="adm-line-svg"
        role="img"
        aria-label="Grafik Omzet dan HPP 14 hari"
        onMouseLeave={() => setHoverIdx(null)}
      >
        {[0, 0.5, 1].map((ratio) => {
          const y = padT + innerH * (1 - ratio);
          const val = Math.round(maxVal * ratio);
          const lbl =
            val >= 1_000_000
              ? `${(val / 1_000_000).toFixed(1)}jt`
              : val >= 1_000
                ? `${Math.round(val / 1_000)}rb`
                : "0";
          return (
            <g key={ratio}>
              <line
                x1={padL}
                y1={y}
                x2={w - padR}
                y2={y}
                stroke="var(--line)"
                strokeDasharray="3 3"
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--mu)"
              >
                {lbl}
              </text>
            </g>
          );
        })}

        {areaCoords && (
          <polygon points={areaCoords} fill="var(--ac)" fillOpacity="0.14" />
        )}
        {revCoords && (
          <polyline
            points={revCoords}
            fill="none"
            stroke="var(--ac)"
            strokeWidth="2.6"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}
        {cogsCoords && (
          <polyline
            points={cogsCoords}
            fill="none"
            stroke="var(--or)"
            strokeWidth="2.2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        )}

        {points.map((p, i) => (
          <g key={p.date} onMouseEnter={() => setHoverIdx(i)}>
            <rect
              x={toX(i) - stepX / 2}
              y={padT}
              width={stepX}
              height={innerH}
              fill="transparent"
            />
            {hoverIdx === i && (
              <>
                <line
                  x1={toX(i)}
                  y1={padT}
                  x2={toX(i)}
                  y2={padT + innerH}
                  stroke="var(--line)"
                />
                <circle cx={toX(i)} cy={toY(p.revenue)} r="4" fill="var(--ac)" />
                <circle cx={toX(i)} cy={toY(p.cogs)} r="3.5" fill="var(--or)" />
              </>
            )}
            {(i % 2 === 0 || i === points.length - 1) && (
              <text
                x={toX(i)}
                y={h - 6}
                textAnchor="middle"
                fontSize="11"
                fill="var(--mu)"
              >
                {p.label}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

function CategoryDonutChart({
  items,
}: {
  items: AdminDashboardResponse["category_sales_today"];
}) {
  const total = items.reduce((acc, i) => acc + i.revenue, 0);
  if (total <= 0) {
    return (
      <p className="adm-empty" style={{ marginTop: "48px" }}>
        Belum ada penjualan kategori hari ini.
      </p>
    );
  }

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const segments = items.reduce<
    {
      category: string;
      revenue: number;
      color: string;
      dash: number;
      offset: number;
      pct: number;
    }[]
  >((acc, item, idx) => {
    const used = acc.reduce((sum, s) => sum + s.dash, 0);
    const ratio = item.revenue / total;
    const dash = ratio * circumference;
    acc.push({
      category: item.category,
      revenue: item.revenue,
      color: CHART_COLORS[idx % CHART_COLORS.length]!,
      dash,
      offset: -used,
      pct: Math.round(ratio * 100),
    });
    return acc;
  }, []);

  return (
    <div className="adm-donut-wrap">
      <svg
        viewBox="0 0 180 180"
        className="adm-donut-svg"
        role="img"
        aria-label="Penjualan hari ini per kategori"
      >
        <circle
          cx="90"
          cy="90"
          r={radius}
          fill="none"
          stroke="var(--line)"
          strokeWidth="22"
        />
        {segments.map((seg) => (
          <circle
            key={seg.category}
            cx="90"
            cy="90"
            r={radius}
            fill="none"
            stroke={seg.color}
            strokeWidth="22"
            strokeDasharray={`${seg.dash} ${circumference - seg.dash}`}
            strokeDashoffset={seg.offset}
            transform="rotate(-90 90 90)"
          />
        ))}
        <text
          x="90"
          y="86"
          textAnchor="middle"
          fontSize="11"
          fill="var(--mu)"
        >
          Hari ini
        </text>
        <text
          x="90"
          y="104"
          textAnchor="middle"
          fontSize="14"
          fontWeight="700"
          fill="var(--tx)"
        >
          {fmtShortJt(total)}
        </text>
      </svg>

      <div className="adm-donut-legend">
        {segments.map((seg) => (
          <div key={seg.category} className="adm-donut-row">
            <span>
              <i style={{ background: seg.color }} />
              {seg.category}
            </span>
            <b>
              {seg.pct}% · {fmtRp(seg.revenue)}
            </b>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminDashboardView({
  initialData,
}: {
  initialData: AdminDashboardResponse;
}) {
  const [data, setData] = useState<AdminDashboardResponse>(initialData);
  const [refreshing, setRefreshing] = useState(false);

  const reload = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await fetch("/api/admin/dashboard", { cache: "no-store" });
      if (res.ok) {
        setData(unwrapApiData<AdminDashboardResponse>(await res.json()));
      }
    } catch {
      // ignore transient network error
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") reload();
    }, 15_000);
    return () => clearInterval(timer);
  }, [reload]);

  const isOwner = data.role === "owner";

  return (
    <div>
      <div className="adm-tb">
        <small>
          Diperbarui <b>{fmtHM(data.updated_at)}</b> · {data.today_transactions}{" "}
          struk hari ini
        </small>
        <div className="adm-acts">
          <button
            type="button"
            className="adm-btn out sm"
            disabled={refreshing}
            onClick={reload}
          >
            {refreshing ? "Menyegarkan…" : "Segarkan"}
          </button>
        </div>
      </div>

      <div className="adm-kpis">
        <div className="adm-kpi">
          <i style={{ background: "var(--ac)" }} />
          <span>Omzet hari ini</span>
          <b>{fmtRp(data.today_revenue)}</b>
          <small>{data.today_transactions} struk</small>
        </div>

        <div className="adm-kpi">
          <i style={{ background: "#2e9e5b" }} />
          <span>Laba kotor hari ini</span>
          <b>{fmtRp(data.today_net_profit)}</b>
          <small>
            margin {data.today_margin_pct.toFixed(1).replace(".", ",")}%
          </small>
        </div>

        <div className="adm-kpi">
          <i style={{ background: "var(--or)" }} />
          <span>Omzet bulan ini</span>
          <b>{fmtShortJt(data.month_revenue)}</b>
          <small>
            {data.top_menu
              ? `Terlaris: ${data.top_menu.name} (${data.top_menu.qty})`
              : "bulan berjalan"}
          </small>
        </div>

        <div className="adm-kpi">
          <i
            style={{
              background: data.low_stock.length ? "#B3261E" : "#2e9e5b",
            }}
          />
          <span>Stok menipis atau habis</span>
          <b>{data.low_stock.length} bahan</b>
          <small>dari {data.total_ingredients} bahan</small>
        </div>

        <div className="adm-kpi">
          <i style={{ background: "#3b7fc4" }} />
          <span>Nilai persediaan</span>
          <b>{fmtShortJt(data.inventory_value)}</b>
          <small>harga rata-rata bahan</small>
        </div>

        <div className="adm-kpi">
          <i style={{ background: "#e0a02f" }} />
          <span>Waste bulan ini</span>
          <b>{fmtRp(data.month_waste_cost)}</b>
          <small>biaya bahan terbuang</small>
        </div>

        <div className="adm-kpi">
          <i
            style={{
              background: data.low_margin_products.length
                ? "#e0a02f"
                : "#2e9e5b",
            }}
          />
          <span>Menu margin di bawah 40%</span>
          <b>{data.low_margin_products.length} menu</b>
          <small>
            {data.low_margin_products.length > 0
              ? data.low_margin_products
                  .slice(0, 2)
                  .map((p) => p.name)
                  .join(", ")
              : "semua sehat"}
          </small>
        </div>

        {isOwner && (
          <div className="adm-kpi">
            <i
              style={{
                background: data.shifts_need_review_count
                  ? "#B3261E"
                  : "#2e9e5b",
              }}
            />
            <span>Tutup kasir berselisih</span>
            <b>{data.shifts_need_review_count} shift</b>
            <small>audit selisih blind close</small>
          </div>
        )}
      </div>

      {data.pending_waste_count > 0 && (
        <div className="adm-alert">
          <b>{data.pending_waste_count} laporan waste</b> menunggu persetujuan di{" "}
          <Link href="/admin/waste" style={{ fontWeight: 700 }}>
            Waste
          </Link>
          .
        </div>
      )}

      <div className="adm-g2">
        <section className="adm-p2">
          <h2>Omzet dan HPP 14 hari</h2>
          <RevenueCogsChart points={data.sales_14_days} />
        </section>

        <section className="adm-p2">
          <h2>Penjualan hari ini per kategori</h2>
          <CategoryDonutChart items={data.category_sales_today} />
        </section>
      </div>

      <div className="adm-g3">
        <section className="adm-p2">
          <h2>Stok paling rendah</h2>
          <div className="adm-lst">
            {data.lowest_stock.map((i) => {
              const pct = Math.max(
                2,
                Math.min(100, Math.round((i.current_stock / i.capacity) * 100)),
              );
              return (
                <div key={i.id}>
                  <div className="adm-li">
                    <b>{i.name}</b>
                    <span>
                      <span
                        className={`adm-pill ${
                          i.status === "out"
                            ? "out"
                            : i.status === "low"
                              ? "wait"
                              : "ok"
                        }`}
                      >
                        {i.status === "out"
                          ? "Habis"
                          : i.status === "low"
                            ? "Menipis"
                            : "Aman"}
                      </span>{" "}
                      {fmtDec(i.current_stock)} {i.unit}
                    </span>
                  </div>
                  <div className="adm-meter">
                    <i
                      style={{
                        width: `${pct}%`,
                        background:
                          i.status === "out"
                            ? "#B3261E"
                            : i.status === "low"
                              ? "#e0a02f"
                              : "#2e9e5b",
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
            style={{ marginTop: "12px", display: "inline-block" }}
          >
            Buka inventori
          </Link>
        </section>

        <section className="adm-p2">
          <h2>Transaksi terbaru</h2>
          {data.recent_transactions.length === 0 ? (
            <p className="adm-empty">Belum ada transaksi dibayar.</p>
          ) : (
            <div className="adm-lst">
              {data.recent_transactions.map((tx) => (
                <div key={tx.id} className="adm-li adm-li-row">
                  <div>
                    <b>{tx.id}</b>
                    <small style={{ display: "block" }}>
                      {fmtHM(tx.ts)} · {tx.items_summary}
                    </small>
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <b>{fmtRp(tx.total)}</b>
                    <small style={{ display: "block" }}>
                      laba {fmtRp(tx.profit)}
                    </small>
                  </div>
                </div>
              ))}
            </div>
          )}
          <Link
            href="/admin/reports"
            className="adm-btn out sm"
            style={{ marginTop: "12px", display: "inline-block" }}
          >
            Lihat laporan
          </Link>
        </section>

        <section className="adm-p2">
          <h2>Waste terbaru</h2>
          {data.recent_waste.length === 0 ? (
            <p className="adm-empty">Belum ada catatan waste.</p>
          ) : (
            <div className="adm-lst">
              {data.recent_waste.map((w) => (
                <div key={w.id} className="adm-li adm-li-row">
                  <div>
                    <b>
                      {w.ingredient_name} ({fmtDec(w.qty)} {w.unit})
                    </b>
                    <small style={{ display: "block" }}>
                      {w.reason} · {w.reported_by}
                    </small>
                  </div>
                  <div style={{ textAlign: "right", flexShrink: 0 }}>
                    <b>{fmtRp(w.cost)}</b>
                    <div>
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
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
