"use client";

import { ProfileDropdown } from "@/components/shared/ProfileDropdown";
import { OrdersBoard } from "@/components/web-pos/OrderQueueBoard";
import {
  AdjustStockDialog,
  CancelOrderDialog,
  ConfirmCashDialog,
  NewIngredientDialog,
  ReceiptDialog,
  WalkInOrderDialog,
} from "@/components/web-pos/PosModalExports";
import {
  BlindCloseDialog,
  OpenShiftDialog,
  ReportWasteDialog,
} from "@/components/web-pos/dialogs/ShiftModals";
import { StockView } from "@/components/web-pos/IngredientStockPanel";
import {
  formatHM,
  type StaffOrderView,
  type StockSnapshot,
} from "@/components/web-pos/posTypes";
import { extractApiErrorMessage, unwrapApiData } from "@/lib/apiClient";
import { toggleTheme } from "@/lib/theme";
import type { ApiSchemas, PosActiveShiftView, PosSession } from "@/types/api";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

interface PosAppProps {
  session: PosSession;
  initialMenu: ApiSchemas["MenuResponse"];
}

type ModalState =
  | { type: "none" }
  | { type: "cash"; order: StaffOrderView }
  | { type: "cancel"; order: StaffOrderView }
  | { type: "receipt"; order: StaffOrderView }
  | { type: "walkin" }
  | { type: "adjust"; ingredient: ApiSchemas["Ingredient"] }
  | { type: "new-ingredient" }
  | { type: "open-shift" }
  | { type: "close-shift" }
  | { type: "waste" };

export function PosApp({ session, initialMenu }: PosAppProps) {
  const router = useRouter();
  const [tab, setTab] = useState<"orders" | "stock">("orders");
  const [orders, setOrders] = useState<StaffOrderView[]>([]);
  const [stock, setStock] = useState<StockSnapshot | null>(null);
  const [menu, setMenu] = useState<ApiSchemas["MenuResponse"]>(initialMenu);
  const [activeShift, setActiveShift] = useState<PosActiveShiftView | null>(null);
  const [modal, setModal] = useState<ModalState>({ type: "none" });
  const [toast, setToast] = useState("");

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3400);
    return () => clearTimeout(t);
  }, [toast]);

  const refreshAll = useCallback(async () => {
    try {
      const [ordRes, stkRes, menuRes, shiftRes] = await Promise.all([
        fetch("/api/v1/staff/orders", { cache: "no-store" }),
        fetch("/api/v1/stock/ingredients", { cache: "no-store" }),
        fetch("/api/v1/menu", { cache: "no-store" }),
        fetch("/api/v1/staff/shifts/active", { cache: "no-store" }),
      ]);
      if (ordRes.status === 401) {
        router.refresh();
        return;
      }
      if (ordRes.ok) {
        const d = unwrapApiData<{ orders: StaffOrderView[] }>(await ordRes.json());
        setOrders(d.orders);
      }
      if (stkRes.ok) {
        setStock(unwrapApiData<StockSnapshot>(await stkRes.json()));
      }
      if (menuRes.ok) {
        setMenu(unwrapApiData<ApiSchemas["MenuResponse"]>(await menuRes.json()));
      }
      if (shiftRes.ok) {
        const sd = unwrapApiData<{ shift: PosActiveShiftView | null }>(
          await shiftRes.json(),
        );
        setActiveShift(sd.shift);
      }
    } catch {
      // ignore transient network error
    }
  }, [router]);

  // Sinkronisasi berkala setiap 3 detik; otomatis jeda saat tab tidak aktif
  useEffect(() => {
    const run = () => {
      if (document.visibilityState === "hidden") return;
      refreshAll();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") refreshAll();
    };
    refreshAll();
    const timer = setInterval(run, 3000);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refreshAll]);

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.refresh();
  };

  const handleStartOrder = async (order: StaffOrderView) => {
    const res = await fetch(`/api/v1/staff/orders/${order.order_no}/start`, {
      method: "POST",
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error?.message ?? "Gagal memulai pesanan.");
      return;
    }
    showToast(`${order.order_no} mulai diproses. Stok bahan dikurangi.`);
    refreshAll();
  };

  const handleCompleteOrder = async (order: StaffOrderView) => {
    const res = await fetch(`/api/v1/staff/orders/${order.order_no}/complete`, {
      method: "POST",
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(extractApiErrorMessage(data, "Gagal menyelesaikan pesanan."));
      return;
    }
    showToast(`${order.order_no} selesai. Panggil ${order.customer_name}.`);
    refreshAll();
  };

  const handleMarkEmpty = async (ing: ApiSchemas["Ingredient"]) => {
    const res = await fetch(`/api/v1/stock/ingredients/${ing.id}/mark-empty`, {
      method: "POST",
    });
    if (!res.ok) {
      showToast("Gagal menandai bahan habis.");
      return;
    }
    showToast(`${ing.name} ditandai habis. Menu terkait otomatis nonaktif.`);
    refreshAll();
  };

  const myTasksCount = orders.filter((o) =>
    session.role === "kasir"
      ? o.status === "pending_payment"
      : o.status === "paid" || o.status === "preparing",
  ).length;

  const lowStockCount =
    stock?.ingredients.filter((i) => i.status !== "ok").length ?? 0;

  return (
    <div className="pos-root">
      <header className="pos-top kk-glass">
        <div className="pos-brand">
          <span className="pos-logo">
            <svg aria-hidden="true">
              <use href="#cup" />
            </svg>
          </span>
          <div>
            <b>Kopi Kami</b>
            <small>POS kasir dan barista</small>
          </div>
        </div>

        <div className="pos-tr">
          {session.role === "kasir" &&
            (activeShift ? (
              <button
                type="button"
                className="pos-btn warn"
                onClick={() => setModal({ type: "close-shift" })}
              >
                Tutup Shift (Blind Close)
              </button>
            ) : (
              <button
                type="button"
                className="pos-btn pri"
                onClick={() => setModal({ type: "open-shift" })}
              >
                Buka Shift
              </button>
            ))}
          <button
            type="button"
            className="pos-btn out"
            onClick={() => setModal({ type: "waste" })}
          >
            Lapor Waste
          </button>
          <Link href="/" className="pos-btn out" style={{ textDecoration: "none" }}>
            Web Pembeli
          </Link>
          <Link href="/admin" className="pos-btn out" style={{ textDecoration: "none" }}>
            Admin
          </Link>
          <button
            type="button"
            className="kk-ib"
            onClick={toggleTheme}
            aria-label="Ganti tema terang atau gelap"
          >
            ◐
          </button>
          <ProfileDropdown
            name={session.full_name}
            roleLabel={session.role === "kasir" ? "KASIR" : "BARISTA"}
            email={session.email}
            picture={session.picture}
            stats={[
              {
                icon: "shift",
                title:
                  session.role === "kasir"
                    ? activeShift
                      ? "Shift Kas Aktif"
                      : "Shift Belum Dibuka"
                    : "Mode Barista",
                subtitle:
                  session.role === "kasir"
                    ? activeShift
                      ? `Modal awal Rp ${activeShift.opening_cash.toLocaleString("id-ID")}`
                      : "Buka shift sebelum memproses transaksi"
                    : `${myTasksCount} pesanan menunggu / diproses`,
                accent:
                  session.role === "kasir"
                    ? activeShift
                      ? "ok"
                      : "warn"
                    : "brand",
              },
              {
                icon: "clock",
                title: "Sedang Melayani",
                subtitle: `Login sejak ${formatHM(session.logged_in_at)}`,
                accent: "brand",
              },
            ]}
            secondaryActionLabel="Ganti Tema"
            onSecondaryAction={toggleTheme}
            onLogout={handleLogout}
          />
        </div>
      </header>

      <div className="pos-app" style={{ paddingBottom: 0, marginBottom: "10px" }}>
        <nav className="pos-tabs" role="tablist" aria-label="Tampilan">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "orders"}
            onClick={() => setTab("orders")}
          >
            Pesanan
            {myTasksCount > 0 && <b>{myTasksCount}</b>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "stock"}
            onClick={() => setTab("stock")}
          >
            Stok dan menu
            {lowStockCount > 0 && <b>{lowStockCount}</b>}
          </button>
        </nav>
      </div>

      <main className="pos-app">
        {tab === "orders" ? (
          <OrdersBoard
            role={session.role}
            orders={orders}
            onConfirmCash={(order) => setModal({ type: "cash", order })}
            onCancel={(order) => setModal({ type: "cancel", order })}
            onStart={handleStartOrder}
            onComplete={handleCompleteOrder}
            onPrintReceipt={(order) => setModal({ type: "receipt", order })}
            onOpenWalkIn={() => setModal({ type: "walkin" })}
          />
        ) : (
          <StockView
            role={session.role}
            stock={stock}
            onAdjust={(ingredient) => setModal({ type: "adjust", ingredient })}
            onMarkEmpty={handleMarkEmpty}
            onAddNew={() => setModal({ type: "new-ingredient" })}
          />
        )}
      </main>

      <footer className="pos-foot kk-glass">
        <div className="pos-fg">
          <div>
            <div className="pos-brand">
              <span className="pos-logo">
                <svg aria-hidden="true">
                  <use href="#cup" />
                </svg>
              </span>
              <div>
                <b>Kopi Kami</b>
                <small>POS kasir dan barista</small>
              </div>
            </div>
            <p style={{ marginTop: "12px", color: "var(--mu)" }}>
              Pesan online, bayar mudah, ambil tanpa antre.
            </p>
          </div>
          <div>
            <h3 style={{ fontSize: "16px", margin: "0 0 8px" }}>Pembagian tugas</h3>
            <p style={{ margin: "0 0 8px", color: "var(--mu)" }}>
              <b>Kasir</b>
              <br />
              Terima pembayaran dan uang, buat pesanan di kasir, batalkan pesanan dengan alasan, dan cetak struk.
            </p>
            <p style={{ margin: 0, color: "var(--mu)" }}>
              <b>Barista</b>
              <br />
              Buat pesanan yang sudah dibayar dan atur stok bahan. Tidak menangani uang.
            </p>
          </div>
          <div>
            <h3 style={{ fontSize: "16px", margin: "0 0 8px" }}>Bantuan</h3>
            <p style={{ margin: "0 0 8px", color: "var(--mu)" }}>
              Jam operasional 08.00–21.00
            </p>
            <p style={{ margin: 0, color: "var(--mu)" }}>
              Login menggunakan akun Google terdaftar.
            </p>
          </div>
        </div>
        <p style={{ textAlign: "center", color: "var(--mu)", fontSize: "13px", margin: "20px 0 0" }}>
          © {new Date().getFullYear()} Kopi Kami · POS
        </p>
      </footer>

      {/* Modals */}
      {modal.type === "cash" && (
        <ConfirmCashDialog
          order={modal.order}
          onClose={() => setModal({ type: "none" })}
          onSubmit={async (cashReceived) => {
            const res = await fetch(
              `/api/v1/staff/orders/${modal.order.order_no}/payment/confirm-cash`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ cash_received: cashReceived }),
              },
            );
            const raw = await res.json();
            if (!res.ok) {
              showToast(extractApiErrorMessage(raw, "Gagal konfirmasi pembayaran."));
              return;
            }
            showToast(`Pembayaran ${modal.order.order_no} diterima. Masuk Waiting list barista.`);
            await refreshAll();
            setModal({ type: "receipt", order: unwrapApiData<StaffOrderView>(raw) });
          }}
        />
      )}

      {modal.type === "cancel" && (
        <CancelOrderDialog
          order={modal.order}
          onClose={() => setModal({ type: "none" })}
          onSubmit={async (reason, note, supervisorPin) => {
            const res = await fetch(
              `/api/v1/staff/orders/${modal.order.order_no}/cancel`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  reason,
                  note,
                  ...(supervisorPin ? { supervisor_pin: supervisorPin } : {}),
                }),
              },
            );
            const data = await res.json();
            if (!res.ok) {
              showToast(data.error?.message ?? "Gagal membatalkan pesanan.");
              return;
            }
            showToast(`${modal.order.order_no} dibatalkan: ${reason}.`);
            setModal({ type: "none" });
            refreshAll();
          }}
        />
      )}

      {modal.type === "receipt" && (
        <ReceiptDialog
          order={modal.order}
          cashierName={session.full_name}
          onClose={() => setModal({ type: "none" })}
        />
      )}

      {modal.type === "walkin" && (
        <WalkInOrderDialog
          menu={menu}
          onClose={() => setModal({ type: "none" })}
          onCreated={(created) => {
            showToast(`Pesanan ${created.order_no} dibuat. Masuk Waiting list barista.`);
            refreshAll();
            setModal({ type: "receipt", order: created });
          }}
        />
      )}

      {modal.type === "adjust" && (
        <AdjustStockDialog
          ingredient={modal.ingredient}
          onClose={() => setModal({ type: "none" })}
          onSave={async (quantity, note) => {
            const res = await fetch(
              `/api/v1/stock/ingredients/${modal.ingredient.id}/adjustments`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ quantity, note }),
              },
            );
            if (!res.ok) {
              showToast("Gagal memperbarui stok.");
              return;
            }
            showToast(`${modal.ingredient.name}: stok diperbarui.`);
            setModal({ type: "none" });
            refreshAll();
          }}
        />
      )}

      {modal.type === "new-ingredient" && (
        <NewIngredientDialog
          onClose={() => setModal({ type: "none" })}
          onSave={async (payload) => {
            const res = await fetch("/api/v1/stock/ingredients", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!res.ok) {
              throw new Error(data.error?.message ?? "Gagal menambah bahan.");
            }
            showToast(`Bahan baru ditambahkan: ${payload.name}.`);
            setModal({ type: "none" });
            refreshAll();
          }}
        />
      )}

      {modal.type === "open-shift" && (
        <OpenShiftDialog
          onClose={() => setModal({ type: "none" })}
          onSubmit={async (openingCash) => {
            const res = await fetch("/api/v1/staff/shifts/open", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ opening_cash: openingCash }),
            });
            const data = await res.json();
            if (!res.ok) {
              showToast(data.error?.message ?? "Gagal membuka shift.");
              return;
            }
            showToast("Shift kasir dibuka. Selamat bekerja!");
            setModal({ type: "none" });
            refreshAll();
          }}
        />
      )}

      {modal.type === "close-shift" && activeShift && (
        <BlindCloseDialog
          openedAt={activeShift.opened_at}
          onClose={() => setModal({ type: "none" })}
          onSubmit={async (physicalCash) => {
            const res = await fetch("/api/v1/staff/shifts/close", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ physical_cash: physicalCash }),
            });
            const raw = await res.json();
            if (!res.ok) {
              showToast(extractApiErrorMessage(raw, "Gagal menutup shift."));
              return;
            }
            const closed = unwrapApiData<{ message?: string }>(raw);
            showToast(closed.message ?? "Shift ditutup (Blind Close).");
            setModal({ type: "none" });
            refreshAll();
          }}
        />
      )}

      {modal.type === "waste" && stock && (
        <ReportWasteDialog
          ingredients={stock.ingredients}
          onClose={() => setModal({ type: "none" })}
          onSubmit={async (payload) => {
            const res = await fetch("/api/v1/staff/waste", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!res.ok) {
              showToast(data.error?.message ?? "Gagal mengirim laporan waste.");
              return;
            }
            showToast("Laporan waste dikirim ke Admin untuk persetujuan.");
            setModal({ type: "none" });
            refreshAll();
          }}
        />
      )}

      {toast && (
        <div className="pos-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}
