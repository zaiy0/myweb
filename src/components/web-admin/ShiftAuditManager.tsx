"use client";

import { fmtDateTime, fmtRp } from "@/components/web-admin/adminFormatters";
import { unwrapApiData } from "@/lib/apiClient";
import type { AdminShiftAuditView, ReportRange } from "@/types/api";
import { useState } from "react";

export function ShiftAuditManager({
  initialShifts,
}: {
  initialShifts: { shifts: AdminShiftAuditView[]; minus_count: number };
}) {
  const [range, setRange] = useState<ReportRange>("month");
  const [report, setReport] = useState(initialShifts);
  const [loading, setLoading] = useState(false);

  const changeRange = async (next: ReportRange) => {
    setRange(next);
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/reports/shifts?range=${next}`, {
        cache: "no-store",
      });
      if (res.ok) {
        setReport(
          unwrapApiData<{
            shifts: AdminShiftAuditView[];
            minus_count: number;
          }>(await res.json()),
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const openCount = report.shifts.filter((s) => s.closed_at === null).length;
  const matchedCount = report.shifts.filter((s) => s.diff === 0).length;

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
        <small>
          Kasir menutup shift dengan <b>Blind Close</b>; selisih kas hanya dapat
          diaudit di halaman ini.
        </small>
      </div>

      <div className="adm-kpis">
        <div className="adm-kpi">
          <i style={{ background: "var(--ac)" }} />
          <span>Total shift</span>
          <b>{report.shifts.length}</b>
          <small>{openCount} shift sedang berjalan</small>
        </div>
        <div className="adm-kpi">
          <i style={{ background: "#2e9e5b" }} />
          <span>Shift cocok</span>
          <b>{matchedCount}</b>
          <small>uang fisik sama dengan ekspektasi sistem</small>
        </div>
        <div className="adm-kpi">
          <i
            style={{
              background: report.minus_count > 0 ? "#B3261E" : "#2e9e5b",
            }}
          />
          <span>Shift selisih minus</span>
          <b>{report.minus_count}</b>
          <small>perlu perhatian &amp; audit kas</small>
        </div>
      </div>

      <section className="adm-p2">
        <h2>Audit Tutup Kasir (Blind Close)</h2>
        {report.shifts.length === 0 ? (
          <p className="adm-empty">Belum ada shift pada rentang ini.</p>
        ) : (
          <div className="adm-tw">
            <table>
              <thead>
                <tr>
                  <th>Kasir</th>
                  <th>Buka Shift</th>
                  <th>Tutup Shift</th>
                  <th className="r">Modal Awal</th>
                  <th className="r">Ekspektasi Sistem</th>
                  <th className="r">Uang Fisik</th>
                  <th className="r">Selisih</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {report.shifts.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <b>{s.cashier}</b>
                    </td>
                    <td>{fmtDateTime(s.opened_at)}</td>
                    <td>
                      {s.closed_at ? (
                        fmtDateTime(s.closed_at)
                      ) : (
                        <span className="adm-pill info">Sedang buka</span>
                      )}
                    </td>
                    <td className="r">{fmtRp(s.opening_cash)}</td>
                    <td className="r">{fmtRp(s.expected_cash)}</td>
                    <td className="r">
                      {s.physical_cash !== null ? fmtRp(s.physical_cash) : "—"}
                    </td>
                    <td className="r">
                      {s.diff === null ? (
                        "—"
                      ) : (
                        <span
                          className={
                            s.diff < 0 ? "adm-dn" : s.diff > 0 ? "adm-up" : ""
                          }
                        >
                          {s.diff > 0 ? "+" : ""}
                          {fmtRp(s.diff)}
                        </span>
                      )}
                    </td>
                    <td>
                      {s.diff === null ? (
                        <span className="adm-pill n">Aktif</span>
                      ) : s.diff === 0 ? (
                        <span className="adm-pill ok">Cocok</span>
                      ) : s.diff < 0 ? (
                        <span className="adm-pill out">Minus</span>
                      ) : (
                        <span className="adm-pill wait">Lebih</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
