"use client";

import { fmtDateTime, fmtRp } from "@/components/web-admin/adminFormatters";
import { unwrapApiData } from "@/lib/apiClient";
import type {
  AdminSalesReportResponse,
  AdminShiftAuditView,
  ReportRange,
} from "@/types/api";
import { useState } from "react";

export function AdminReportsView({
  initialSales,
  initialShifts,
}: {
  initialSales: AdminSalesReportResponse;
  initialShifts: { shifts: AdminShiftAuditView[]; minus_count: number };
}) {
  const [range, setRange] = useState<ReportRange>(initialSales.range);
  const [salesReport, setSalesReport] = useState(initialSales);
  const [shiftsReport, setShiftsReport] = useState(initialShifts);
  const [loading, setLoading] = useState(false);

  const changeRange = async (next: ReportRange) => {
    setRange(next);
    setLoading(true);
    try {
      const [sRes, shRes] = await Promise.all([
        fetch(`/api/admin/reports/sales?range=${next}`, { cache: "no-store" }),
        fetch(`/api/admin/reports/shifts?range=${next}`, { cache: "no-store" }),
      ]);
      if (sRes.ok) {
        setSalesReport(
          unwrapApiData<AdminSalesReportResponse>(await sRes.json()),
        );
      }
      if (shRes.ok) {
        setShiftsReport(
          unwrapApiData<{
            shifts: AdminShiftAuditView[];
            minus_count: number;
          }>(await shRes.json()),
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const exportCsv = () => {
    const q = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
    const rows = [
      ["No Nota", "Waktu", "Kasir", "Item", "Metode", "Status", "Total", "HPP"]
        .map(q)
        .join(","),
      ...[...salesReport.sales]
        .sort((a, b) => a.ts - b.ts)
        .map((s) =>
          [
            s.id,
            new Date(s.ts).toLocaleString("id-ID"),
            s.cashier,
            s.items.map((i) => `${i.qty}x ${i.name}`).join("; "),
            s.pay_method,
            s.status,
            Math.round(s.total),
            Math.round(s.cogs),
          ]
            .map(q)
            .join(","),
        ),
    ];
    const blob = new Blob([`\ufeff${rows.join("\r\n")}`], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `transaksi-${range}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const maxDaily = Math.max(...salesReport.daily.map((d) => d.revenue), 1);

  return (
    <div>
      <div className="adm-tb">
        <div className="adm-chips">
          {(
            [
              ["today", "Hari ini"],
              ["week", "Minggu ini"],
              ["month", "Bulan ini"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className="adm-chip"
              aria-pressed={range === key}
              disabled={loading}
              onClick={() => changeRange(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="adm-acts">
          <button type="button" className="adm-btn out" onClick={exportCsv}>
            Export CSV (Excel)
          </button>
        </div>
      </div>

      <div className="adm-kpis">
        <div className="adm-kpi">
          <i style={{ background: "var(--ac)" }} />
          <span>Omzet</span>
          <b>{fmtRp(salesReport.revenue)}</b>
          <small>{salesReport.paid_count} transaksi Paid</small>
        </div>
        <div className="adm-kpi">
          <i style={{ background: "var(--or)" }} />
          <span>HPP</span>
          <b>{fmtRp(salesReport.cogs)}</b>
          <small>modal bahan terjual</small>
        </div>
        <div className="adm-kpi">
          <i
            style={{
              background: salesReport.net_profit >= 0 ? "#2e9e5b" : "#B3261E",
            }}
          />
          <span>Laba bersih (omzet − HPP)</span>
          <b>{fmtRp(salesReport.net_profit)}</b>
          <small>
            margin {salesReport.margin_pct.toFixed(1).replace(".", ",")}%
          </small>
        </div>
      </div>

      {salesReport.daily.length > 1 && (
        <section className="adm-p2">
          <h2>Omzet per hari</h2>
          <div className="adm-bars" style={{ height: "180px" }}>
            {salesReport.daily.map((d) => (
              <div key={d.date}>
                <i
                  style={{ height: `${Math.max(2, (d.revenue / maxDaily) * 100)}%` }}
                  title={fmtRp(d.revenue)}
                />
                <span>{d.label}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {shiftsReport.minus_count > 0 && (
        <div className="adm-alert bad">
          <b>{shiftsReport.minus_count} shift</b> memiliki selisih kas minus pada
          periode ini.
        </div>
      )}

      <section className="adm-p2">
        <h2>Audit shift kasir (blind close)</h2>
        <div className="adm-tw">
          <table>
            <thead>
              <tr>
                <th>Kasir</th>
                <th>Buka</th>
                <th>Tutup</th>
                <th className="r">Uang sistem</th>
                <th className="r">Uang fisik</th>
                <th className="r">Selisih</th>
              </tr>
            </thead>
            <tbody>
              {shiftsReport.shifts.length === 0 ? (
                <tr>
                  <td colSpan={6}>
                    <p className="adm-empty">Tidak ada shift pada periode ini.</p>
                  </td>
                </tr>
              ) : (
                shiftsReport.shifts.map((s) => {
                  const open = !s.closed_at;
                  const neg = s.diff !== null && s.diff < 0;
                  return (
                    <tr key={s.id}>
                      <td>{s.cashier}</td>
                      <td>{fmtDateTime(s.opened_at)}</td>
                      <td>
                        {open ? (
                          <span className="adm-pill info">Berjalan</span>
                        ) : (
                          fmtDateTime(s.closed_at!)
                        )}
                      </td>
                      <td className="r">{fmtRp(s.expected_cash)}</td>
                      <td className="r">
                        {open || s.physical_cash === null
                          ? "-"
                          : fmtRp(s.physical_cash)}
                      </td>
                      <td className={`r${neg ? " neg" : ""}`}>
                        {open || s.diff === null
                          ? "-"
                          : `${s.diff > 0 ? "+" : ""}${fmtRp(s.diff)}`}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="adm-p2">
        <h2>Riwayat transaksi</h2>
        <div className="adm-tw">
          <table>
            <thead>
              <tr>
                <th>No. nota</th>
                <th>Waktu</th>
                <th>Kasir</th>
                <th>Item</th>
                <th>Metode</th>
                <th>Status</th>
                <th className="r">Total</th>
              </tr>
            </thead>
            <tbody>
              {salesReport.sales.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <p className="adm-empty">Belum ada transaksi.</p>
                  </td>
                </tr>
              ) : (
                salesReport.sales.slice(0, 200).map((s) => (
                  <tr key={s.id}>
                    <td>{s.id}</td>
                    <td>{fmtDateTime(s.ts)}</td>
                    <td>{s.cashier}</td>
                    <td>
                      {s.items.map((i) => `${i.qty}x ${i.name}`).join(", ")}
                    </td>
                    <td>{s.pay_method}</td>
                    <td>
                      <span
                        className={`adm-pill ${s.status === "Paid" ? "ok" : "out"}`}
                      >
                        {s.status}
                      </span>
                    </td>
                    <td className="r">{fmtRp(s.total)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {salesReport.sales.length > 200 && (
          <p className="adm-info">
            Menampilkan 200 nota terbaru. Export CSV memuat semua data periode ini.
          </p>
        )}
      </section>
    </div>
  );
}
