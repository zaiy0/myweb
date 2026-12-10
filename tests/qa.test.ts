/// <reference types="bun" />
import assert from "node:assert/strict";
import { beforeEach, describe, it } from "bun:test";
import { POST as demoGooglePost } from "../src/app/api/auth/demo-google/route";
import { GET as healthGet } from "../src/app/api/health/route";
import {
  ROLE_PERMISSIONS,
  type AdminSession,
  type PosSession,
} from "../src/server/lib/auth";
import { IDS } from "../src/server/lib/catalogFallback";
import {
  isRateLimited,
  resetRateLimitsForTest,
} from "../src/server/middleware/rateLimit";
import {
  adjustAdminIngredient,
  authenticateAdmin,
  createAdminProduct,
  createAdminUser,
  getAdminDashboard,
  getAdminShiftsReport,
  listAdminInventory,
  listAdminProducts,
  listAdminUsers,
  reviewAdminWaste,
  softDeleteAdminProduct,
  updateAdminIngredient,
  updateAdminUser,
} from "../src/server/services/web-admin/adminService";
import { getV1Menu } from "../src/server/services/web-pembeli/customerMenuService";
import {
  createV1Order,
  getV1OrderStatus,
} from "../src/server/services/web-pembeli/customerOrderService";
import {
  cancelStaffOrder,
  completeBaristaOrder,
  confirmCashPayment,
  createWalkInOrder,
  listStaffOrders,
  startStaffOrder,
} from "../src/server/services/web-pos/posOrderService";
import {
  closePosShift,
  getActivePosShift,
  openPosShift,
  reportPosWaste,
  verifySupervisorPin,
} from "../src/server/services/web-pos/posShiftService";
import {
  getRuntimeStore,
  resetRuntimeStoreForTest,
} from "../src/server/services/shared/runtimeStore";
import {
  adjustIngredientStock,
  markIngredientEmpty,
} from "../src/server/services/web-pos/posStockService";

const kasirSession: PosSession = {
  employee_id: "emp-kasir",
  full_name: "Rina",
  email: "rina@kopikami.local",
  role: "kasir",
  permissions: ROLE_PERMISSIONS.kasir,
  logged_in_at: new Date().toISOString(),
  exp: Date.now() + 60_000,
};

const baristaSession: PosSession = {
  employee_id: "emp-barista",
  full_name: "Dimas",
  email: "dimas@kopikami.local",
  role: "barista",
  permissions: ROLE_PERMISSIONS.barista,
  logged_in_at: new Date().toISOString(),
  exp: Date.now() + 60_000,
};

const ownerSession: AdminSession = {
  user_id: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0901",
  name: "Budi Hartono",
  email: "owner@kopikami.id",
  role: "owner",
  logged_in_at: new Date().toISOString(),
  exp: Date.now() + 60_000,
};

const headSession: AdminSession = {
  user_id: "0d1c8f6e-2f5b-4e8e-9d1a-6b2d3a1f0902",
  name: "Tika Wulandari",
  email: "head@kopikami.id",
  role: "head_barista",
  logged_in_at: new Date().toISOString(),
  exp: Date.now() + 60_000,
};

describe("Kopi Kami QA & Security Suite (Next.js Modular Monolith)", () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL;
    resetRuntimeStoreForTest();
    resetRateLimitsForTest();
  });

  it("menghitung harga, promo SELA10, dan mencegah pesanan ganda pembeli (Idempotency-Key + conflict)", async () => {
    const input = {
      customer_name: "Budi",
      customer_phone: "081234567890",
      order_type: "pickup" as const,
      payment_method: "qris" as const,
      promo_code: "SELA10",
      items: [
        {
          product_id: IDS.p1,
          qty: 2,
          option_item_ids: [IDS.optDingin, IDS.optNormal, IDS.optBoba],
        },
      ],
    };

    const first = await createV1Order(input, "idem-web-1");
    assert.equal(first.subtotal, 48000);
    assert.equal(first.discount, 4800);
    assert.equal(first.total, 43200);
    assert.equal(first.status, "paid");

    const retry = await createV1Order(input, "idem-web-1");
    assert.equal(retry.order_no, first.order_no);
    assert.equal(getRuntimeStore().orders.length, 1);

    await assert.rejects(
      () =>
        createV1Order(
          { ...input, customer_name: "Orang Lain" },
          "idem-web-1",
        ),
      (err: { code?: string; status?: number }) =>
        err.code === "idempotency_conflict" && err.status === 409,
    );
  });

  it("mewajibkan shift aktif & mencegah pesanan ganda untuk walk-in kasir", async () => {
    const walkInInput = {
      customer_name: "Andi",
      order_type: "pickup" as const,
      items: [
        {
          product_id: IDS.p2,
          qty: 1,
          option_item_ids: [IDS.optPanas, IDS.optNormal],
        },
      ],
      payment: { method: "cash" as const, cash_received: 20000 },
    };

    await assert.rejects(
      () => createWalkInOrder(kasirSession, walkInInput, "idem-pos-1"),
      (err: { code?: string; status?: number }) =>
        err.code === "conflict" && err.status === 409,
    );

    await openPosShift(kasirSession, { opening_cash: 200000 });

    const first = await createWalkInOrder(kasirSession, walkInInput, "idem-pos-1");
    assert.equal(first.status, "paid");
    assert.equal(first.total, 15000);

    const second = await createWalkInOrder(kasirSession, walkInInput, "idem-pos-1");
    assert.equal(second.order_no, first.order_no);
    assert.equal(getRuntimeStore().orders.length, 1);

    await assert.rejects(
      () =>
        createWalkInOrder(
          kasirSession,
          { ...walkInInput, customer_name: "Beda" },
          "idem-pos-1",
        ),
      (err: { code?: string; status?: number }) =>
        err.code === "idempotency_conflict" && err.status === 409,
    );
  });

  it("menolak produk habis (Sirup cokelat = 0 -> Mocha Frappe tidak tersedia)", async () => {
    await assert.rejects(
      () =>
        createV1Order({
          customer_name: "Budi",
          customer_phone: "081234567890",
          order_type: "pickup",
          payment_method: "qris",
          items: [
            {
              product_id: IDS.p4,
              qty: 1,
              option_item_ids: [IDS.optNormal],
            },
          ],
        }),
      (err: { code?: string; status?: number }) =>
        err.code === "product_unavailable" && err.status === 409,
    );
  });

  it("menjaga RBAC Barista (tanpa uang) dan alur status tanpa ready", async () => {
    await openPosShift(kasirSession, { opening_cash: 100000 });

    const cashOrder = await createV1Order({
      customer_name: "Siti",
      customer_phone: "081299998888",
      order_type: "pickup",
      payment_method: "cash",
      items: [
        {
          product_id: IDS.p1,
          qty: 1,
          option_item_ids: [IDS.optPanas, IDS.optNormal],
        },
      ],
    });
    assert.equal(cashOrder.status, "pending_payment");
    assert.equal(listStaffOrders(baristaSession).length, 0);

    const paid = await confirmCashPayment(kasirSession, cashOrder.order_no, 20000);
    assert.equal(paid.status, "paid");

    const baristaList = listStaffOrders(baristaSession);
    assert.equal(baristaList.length, 1);
    assert.equal("total" in baristaList[0], false);
    assert.equal("payment" in baristaList[0], false);

    const beansBefore = getRuntimeStore().ingredients.find((i) => i.key === "ko")!.quantity;
    const preparing = await startStaffOrder(baristaSession, cashOrder.order_no);
    assert.equal(preparing.status, "preparing");
    const beansAfter = getRuntimeStore().ingredients.find((i) => i.key === "ko")!.quantity;
    assert.equal(beansAfter, beansBefore - 18);

    const completed = await completeBaristaOrder(baristaSession, cashOrder.order_no);
    assert.equal(completed.status, "completed");

    const tracked = await getV1OrderStatus(cashOrder.order_no, {
      token: cashOrder.tracking_token,
    });
    assert.equal(tracked.status, "completed");
    assert.equal(tracked.step, 3);
  });

  it("menolak stok minus, menolak Kasir mengubah stok, dan membatasi rate limit", async () => {
    const milk = getRuntimeStore().ingredients.find((i) => i.key === "su")!;

    await assert.rejects(
      () => markIngredientEmpty(kasirSession, milk.id),
      (err: { code?: string; status?: number }) =>
        err.code === "forbidden" && err.status === 403,
    );

    await assert.rejects(
      () => adjustIngredientStock(baristaSession, milk.id, -5),
      (err: { code?: string; status?: number }) =>
        err.code === "validation_failed" && err.status === 400,
    );

    const req = new Request("http://localhost:3000/api/v1/orders", {
      headers: { "x-forwarded-for": "10.0.0.1" },
    });
    assert.equal(isRateLimited(req, "test-rl", 2, 60_000).limited, false);
    assert.equal(isRateLimited(req, "test-rl", 2, 60_000).limited, false);
    assert.equal(isRateLimited(req, "test-rl", 2, 60_000).limited, true);
  });

  it("menjalankan Admin RBAC, Soft Delete, HPP otomatis, Blind Close, dan PIN 6 digit", async () => {
    assert.throws(
      () =>
        authenticateAdmin({
          email: "barista@kopikami.id",
          password: "password123",
        }),
      (err: { code?: string; status?: number }) =>
        err.code === "forbidden" && err.status === 403,
    );
    assert.throws(
      () =>
        authenticateAdmin({
          email: "kasir@kopikami.id",
          password: "password123",
        }),
      (err: { code?: string; status?: number }) =>
        err.code === "forbidden" && err.status === 403,
    );

    const ownerAuth = authenticateAdmin({
      email: "owner@kopikami.id",
      password: "password123",
    });
    assert.equal(ownerAuth.role, "owner");

    assert.throws(
      () => listAdminUsers(headSession),
      (err: { code?: string; status?: number }) =>
        err.code === "forbidden" && err.status === 403,
    );

    await assert.rejects(
      () =>
        updateAdminUser(ownerSession, {
          id: ownerSession.user_id,
          name: ownerSession.name,
          email: ownerSession.email,
          role: "head_barista",
          is_active: true,
        }),
      (err: { code?: string; status?: number }) =>
        err.code === "validation_failed" && err.status === 400,
    );

    const milk = listAdminInventory(ownerSession).ingredients.find((i) =>
      i.name.includes("Susu"),
    )!;
    const created = createAdminProduct(ownerSession, {
      name: "Kopi Uji",
      category: "Kopi",
      price: 25000,
      recipe: [{ ingredient_id: milk.id, qty: 100 }],
    });
    assert.equal(created.cost_price, 1800);

    await updateAdminIngredient(ownerSession, milk.id, {
      name: milk.name,
      unit: milk.unit,
      cost_per_unit: 20,
      min_stock: milk.min_stock,
    });
    const updatedProduct = listAdminProducts(ownerSession).products.find(
      (p) => p.id === created.id,
    )!;
    assert.equal(updatedProduct.cost_price, 2000);

    softDeleteAdminProduct(ownerSession, created.id);
    const menuAfter = await getV1Menu();
    assert.equal(
      menuAfter.products.some((p) => p.id === created.id),
      false,
    );

    const opened = await openPosShift(kasirSession, { opening_cash: 250000 });
    assert.equal(getActivePosShift(kasirSession)?.id, opened.id);

    const closed = await closePosShift(kasirSession, { physical_cash: 240000 });
    assert.equal("expected_cash" in closed, false);
    assert.equal("cash_diff" in closed, false);

    const shiftReport = getAdminShiftsReport(ownerSession, "today");
    assert.equal(shiftReport.shifts[0]?.diff, -10000);

    const waste = await reportPosWaste(baristaSession, {
      ingredient_id: milk.id,
      qty: 50,
      reason: "Tumpah",
    });
    const reviewed = await reviewAdminWaste(ownerSession, waste.id, {
      status: "approved",
    });
    assert.equal(reviewed.status, "approved");

    await assert.rejects(
      () =>
        reviewAdminWaste(ownerSession, waste.id, { status: "rejected" }),
      (err: { code?: string; status?: number }) =>
        err.code === "conflict" && err.status === 409,
    );

    const pinAuth = verifySupervisorPin("123456");
    assert.equal(pinAuth.role, "owner");

    const newHead = await createAdminUser(ownerSession, {
      name: "Dina Head",
      email: "dina@kopikami.id",
      role: "head_barista",
      is_active: true,
      password: "password123",
      pin: "777888",
    });
    assert.equal(newHead.role, "head_barista");

    // Web Admin hanya mengizinkan role owner & head_barista
    await assert.rejects(() =>
      createAdminUser(ownerSession, {
        name: "Bukan Admin",
        email: "nonadmin@kopikami.id",
        role: "kasir",
        is_active: true,
        password: "password123",
        pin: "333444",
      }),
    );

    await adjustAdminIngredient(ownerSession, {
      ingredient_id: milk.id,
      type: "restock",
      qty: 500,
    });
    const dash = getAdminDashboard(ownerSession);
    assert.equal(typeof dash.today_revenue, "number");

    await openPosShift(kasirSession, { opening_cash: 100000 });
    const o = await createV1Order({
      customer_name: "Doni",
      customer_phone: "081211112222",
      order_type: "pickup",
      payment_method: "qris",
      items: [{ product_id: IDS.p7, qty: 1 }],
    });
    const cancelled = await cancelStaffOrder(
      kasirSession,
      o.order_no,
      "customer_request",
      "Batal",
      "123456",
    );
    assert.equal(cancelled.status, "cancelled");
  });

  it("mengembalikan format respons seragam di Route Handler dan memblokir demo-google di production", async () => {
    const healthRes = await healthGet();
    assert.equal(healthRes.status, 200);
    const healthJson = (await healthRes.json()) as {
      success: boolean;
      data: { service: string };
    };
    assert.equal(healthJson.success, true);
    assert.equal(healthJson.data.service, "kopi-kami");

    const prevEnv = process.env.NODE_ENV;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    try {
      const req = new Request("http://localhost:3000/api/auth/demo-google", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: "kasir" }),
      });
      const demoRes = await demoGooglePost(req);
      assert.equal(demoRes.status, 403);
      const demoJson = (await demoRes.json()) as {
        success: boolean;
        error: { code: string };
      };
      assert.equal(demoJson.success, false);
      assert.equal(demoJson.error.code, "forbidden");
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
    }
  });
});
