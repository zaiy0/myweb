import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { IDS } from "../src/lib/catalogFallback";
import { ROLE_PERMISSIONS, type PosSession } from "../src/lib/googleAuth";
import { checkRateLimit, resetRateLimitsForTest } from "../src/lib/rateLimit";
import {
  cancelStaffOrder,
  completeBaristaOrder,
  confirmCashPayment,
  listStaffOrders,
  markIngredientEmpty,
  startStaffOrder,
} from "../src/services/posService";
import { getSharedStore, resetSharedStoreForTest } from "../src/services/posStore";
import { getV1Menu } from "../src/services/v1MenuService";
import { createV1Order, getV1OrderStatus } from "../src/services/v1OrderService";
import type { AdminSession } from "../src/lib/adminAuth";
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
} from "../src/services/adminService";
import { resetAdminStoreForTest } from "../src/services/adminStore";
import {
  closePosShift,
  getActivePosShift,
  openPosShift,
  reportPosWaste,
  verifySupervisorPin,
} from "../src/services/posShiftService";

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

describe("Kopi Kami QA Suite", () => {
  beforeEach(() => {
    delete process.env.DATABASE_URL;
    resetSharedStoreForTest();
    resetRateLimitsForTest();
  });

  it("menghitung harga, topping, promo SELA10, dan Idempotency-Key dengan benar", async () => {
    // Kopi Susu Gula Aren (18000) + Dingin (+2000) + Boba (+4000) = 24000 x 2 = 48000
    // Diskon SELA10 (10%) = 4800 → Total = 43200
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

    const first = await createV1Order(input, "idem-key-1");
    assert.equal(first.subtotal, 48000);
    assert.equal(first.discount, 4800);
    assert.equal(first.total, 43200);
    assert.equal(first.status, "paid");

    // Retry dengan Idempotency-Key yang sama harus mengembalikan pesanan awal tanpa duplikasi
    const second = await createV1Order(input, "idem-key-1");
    assert.equal(second.order_no, first.order_no);
    assert.equal(getSharedStore().orders.length, 1);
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
              product_id: IDS.p4, // Mocha Frappe butuh Sirup cokelat
              qty: 1,
              option_item_ids: [IDS.optNormal],
            },
          ],
        }),
      (err: { code?: string; status?: number }) =>
        err.code === "product_unavailable" && err.status === 409,
    );
  });

  it("menjaga aturan RBAC Barista: tidak ada pending_payment & tidak ada field uang", async () => {
    await createV1Order({
      customer_name: "Tunai User",
      customer_phone: "081200001111",
      order_type: "pickup",
      payment_method: "cash",
      items: [
        { product_id: IDS.p1, qty: 1, option_item_ids: [IDS.optPanas, IDS.optNormal] },
      ],
    });
    await createV1Order({
      customer_name: "QRIS User",
      customer_phone: "081200002222",
      order_type: "pickup",
      payment_method: "qris",
      items: [
        { product_id: IDS.p2, qty: 1, option_item_ids: [IDS.optPanas, IDS.optNormal] },
      ],
    });

    const kasirOrders = listStaffOrders(kasirSession);
    assert.equal(kasirOrders.length, 2);
    assert.ok(kasirOrders[0].total !== undefined);

    const baristaOrders = listStaffOrders(baristaSession);
    assert.equal(baristaOrders.length, 1);
    assert.equal(baristaOrders[0].status, "paid");
    assert.equal(baristaOrders[0].total, undefined);
    assert.equal(baristaOrders[0].subtotal, undefined);
    assert.equal(baristaOrders[0].payment, undefined);
    assert.equal(baristaOrders[0].customer_phone, undefined);
    assert.equal(baristaOrders[0].items[0].unit_price, undefined);
  });

  it("menjalankan alur penuh Pembeli -> Kasir -> Barista -> Pembeli & memotong stok atomik", async () => {
    const coffeeBefore = getSharedStore().ingredients.find((i) => i.key === "ko")!.quantity;

    const created = await createV1Order({
      customer_name: "Siti",
      customer_phone: "081299998888",
      order_type: "dine_in",
      table_no: "5",
      payment_method: "cash",
      items: [
        { product_id: IDS.p2, qty: 2, option_item_ids: [IDS.optPanas, IDS.optNormal] },
      ],
    });

    // Tracking tanpa token/phone ditolak 401
    await assert.rejects(
      () => getV1OrderStatus(created.order_no, {}),
      (err: { status?: number }) => err.status === 401,
    );

    // Tracking dengan token salah ditolak 404
    await assert.rejects(
      () => getV1OrderStatus(created.order_no, { token: "wrong-token" }),
      (err: { status?: number }) => err.status === 404,
    );

    // Barista tidak boleh konfirmasi tunai
    await assert.rejects(
      () => confirmCashPayment(baristaSession, created.order_no, 50000),
      (err: { status?: number }) => err.status === 403,
    );

    // Kasir konfirmasi tunai -> paid
    await confirmCashPayment(kasirSession, created.order_no, 50000);
    let pub = await getV1OrderStatus(created.order_no, { token: created.tracking_token });
    assert.equal(pub.status, "paid");
    assert.equal(pub.step, 1);

    // Kasir tidak boleh start order
    await assert.rejects(
      () => startStaffOrder(kasirSession, created.order_no),
      (err: { status?: number }) => err.status === 403,
    );

    // Barista mulai proses -> preparing & stok biji kopi berkurang 2 * 18g = 36g
    await startStaffOrder(baristaSession, created.order_no);
    const coffeeAfter = getSharedStore().ingredients.find((i) => i.key === "ko")!.quantity;
    assert.equal(coffeeBefore - coffeeAfter, 36);

    pub = await getV1OrderStatus(created.order_no, { token: created.tracking_token });
    assert.equal(pub.status, "preparing");
    assert.equal(pub.step, 2);

    // Pesanan yang sedang diproses tidak boleh dibatalkan Kasir
    await assert.rejects(
      () => cancelStaffOrder(kasirSession, created.order_no, "Pembeli membatalkan"),
      (err: { code?: string; status?: number }) =>
        err.code === "invalid_status_transition" && err.status === 409,
    );

    // Barista tandai selesai -> customer melihat step 3 (Siap diambil)
    await completeBaristaOrder(baristaSession, created.order_no);
    pub = await getV1OrderStatus(created.order_no, { token: created.tracking_token });
    assert.equal(pub.step, 3);
  });

  it("menolak Kasir mengubah stok & membatasi rate limit dengan 429", () => {
    const coffee = getSharedStore().ingredients.find((i) => i.key === "ko")!;
    assert.throws(
      () => markIngredientEmpty(kasirSession, coffee.id),
      (err: { status?: number }) => err.status === 403,
    );

    const req = new Request("http://localhost/api/v1/orders", {
      headers: { "x-forwarded-for": "10.0.0.1" },
    });
    assert.equal(checkRateLimit(req, "test", 2, 60_000), null);
    assert.equal(checkRateLimit(req, "test", 2, 60_000), null);
    const blocked = checkRateLimit(req, "test", 2, 60_000);
    assert.equal(blocked?.status, 429);
    assert.ok(blocked?.headers.get("Retry-After"));
  });
});

describe("Admin Control Center Suite", () => {
  const ownerSession: AdminSession = {
    user_id: "u1",
    name: "Budi Hartono",
    email: "owner@kopikami.id",
    role: "owner",
    logged_in_at: new Date().toISOString(),
    exp: Date.now() + 60_000,
  };

  const headSession: AdminSession = {
    user_id: "u2",
    name: "Tika Wulandari",
    email: "head@kopikami.id",
    role: "head_barista",
    logged_in_at: new Date().toISOString(),
    exp: Date.now() + 60_000,
  };

  beforeEach(() => {
    resetAdminStoreForTest();
    resetSharedStoreForTest();
  });

  it("menolak Barista login ke Admin dan mengizinkan Owner serta Head Barista", () => {
    const owner = authenticateAdmin({
      email: "owner@kopikami.id",
      password: "admin123",
    });
    assert.equal(owner.role, "owner");

    assert.throws(
      () =>
        authenticateAdmin({
          email: "dimas@kopikami.id",
          password: "barista1",
        }),
      (err: { status?: number }) => err.status === 403,
    );
  });

  it("melakukan Soft Delete menu dan menghitung ulang HPP otomatis saat harga bahan berubah", async () => {
    const coffee = getSharedStore().ingredients.find((i) => i.key === "ko")!;
    const milk = getSharedStore().ingredients.find((i) => i.key === "su")!;

    const created = createAdminProduct(ownerSession, {
      name: "Kopi Susu Oat",
      category: "Kopi",
      price: 25000,
      is_best_seller: true,
      is_available: true,
      is_promo: true,
      discount_percent: 10,
      recipe: [
        { ingredient_id: coffee.id, qty: 18 }, // 18 * 260 = 4680
        { ingredient_id: milk.id, qty: 150 }, // 150 * 18 = 2700
      ],
    });
    assert.equal(created.cost_price, 7380);

    // Menu baru & harga promo langsung muncul di Web Pembeli & POS (/api/v1/menu)
    const menuAfterCreate = await getV1Menu();
    const liveMenu = menuAfterCreate.products.find((p) => p.id === created.id);
    assert.ok(liveMenu);
    assert.equal(liveMenu.base_price, 22500); // 25000 diskon 10%

    // Ubah harga Susu segar dari 18 -> 20 -> HPP naik 150 * 2 = 300
    const upd = updateAdminIngredient(ownerSession, milk.id, {
      name: milk.name,
      unit: milk.unit,
      cost_per_unit: 20,
      min_stock: milk.low_threshold,
    });
    assert.ok(upd.recalculated_products >= 1);
    const refreshed = getSharedStore().products.find((p) => p.id === created.id)!;
    assert.equal(refreshed.cost_price, 7680);

    // Soft delete: hilang dari list aktif & Web Pembeli, tapi tetap ada di store dengan deleted_at
    const del = softDeleteAdminProduct(ownerSession, created.id);
    assert.ok(del.deleted_at);
    assert.equal(
      listAdminProducts(ownerSession).products.some((p) => p.id === created.id),
      false,
    );
    assert.equal(
      (await getV1Menu()).products.some((p) => p.id === created.id),
      false,
    );
    assert.ok(getSharedStore().products.find((p) => p.id === created.id)?.deleted_at);
  });

  it("menjaga RBAC /users khusus Owner, validasi PIN 6 digit, dan integrasi stok lintas POS & Admin", async () => {
    assert.throws(
      () => listAdminUsers(headSession),
      (err: { status?: number }) => err.status === 403,
    );

    // PIN bukan 6 digit ditolak
    assert.throws(() =>
      createAdminUser(ownerSession, {
        name: "Baru",
        email: "baru@kopikami.id",
        role: "barista",
        is_active: true,
        password: "password123",
        pin: "1234",
      }),
    );

    const user = createAdminUser(ownerSession, {
      name: "Baru",
      email: "baru@kopikami.id",
      role: "head_barista",
      is_active: true,
      password: "password123",
      pin: "654321",
    });
    assert.equal(user.role, "head_barista");

    // Setujui waste pending (w1: 500 ml susu) -> stok susu di shared store berkurang 500
    const milk = getSharedStore().ingredients.find((i) => i.key === "su")!;
    const before = milk.quantity;
    reviewAdminWaste(ownerSession, "w1", { status: "approved" });
    assert.equal(before - milk.quantity, 500);

    // Restock di Admin langsung menambah stok yang dipakai POS & Web Pembeli
    adjustAdminIngredient(ownerSession, {
      ingredient_id: milk.id,
      type: "restock",
      qty: 1000,
    });
    assert.equal(milk.quantity, before + 500);
    assert.equal(
      listAdminInventory(ownerSession).ingredients.find((i) => i.id === milk.id)
        ?.current_stock,
      before + 500,
    );

    // Pesanan baru dari Web Pembeli langsung terhitung di Dashboard Admin
    const dashBefore = getAdminDashboard(ownerSession);
    await createV1Order({
      customer_name: "Pembeli Integrasi",
      customer_phone: "081299990000",
      order_type: "pickup",
      payment_method: "qris",
      items: [
        {
          product_id: IDS.p1,
          qty: 1,
          option_item_ids: [IDS.optPanas, IDS.optNormal],
        },
      ],
    });
    const dashAfter = getAdminDashboard(ownerSession);
    assert.equal(dashAfter.today_transactions, dashBefore.today_transactions + 1);
    assert.equal(dashAfter.today_revenue, dashBefore.today_revenue + 18000);
    assert.equal(dashAfter.sales_7_days.length, 7);
  });

  it("menjalankan integrasi Open Shift, Blind Close, Lapor Waste POS -> Admin, dan PIN 6 digit Void", async () => {
    // 1. Open Shift kasir -> muncul di POS & Admin Reports
    const opened = openPosShift(kasirSession, { opening_cash: 300_000 });
    assert.equal(getActivePosShift(kasirSession)?.id, opened.id);

    // 2. Blind Close: response ke kasir tidak memuat expected_cash / diff
    const closed = closePosShift(kasirSession, { physical_cash: 295_000 });
    assert.equal(getActivePosShift(kasirSession), null);
    assert.equal("expected_cash" in closed, false);
    assert.equal("diff" in closed, false);

    // Admin melihat audit shift lengkap dengan selisih minus (-5000)
    const shiftAudit = getAdminShiftsReport(ownerSession, "today");
    const audited = shiftAudit.shifts.find((s) => s.id === opened.id);
    assert.ok(audited);
    assert.equal(audited.diff, -5000);

    // 3. Barista melapor waste di POS -> status pending di Admin Inventory -> approve kurangi stok
    const coffee = getSharedStore().ingredients.find((i) => i.key === "ko")!;
    const coffeeBefore = coffee.quantity;
    const reported = reportPosWaste(baristaSession, {
      ingredient_id: coffee.id,
      qty: 100,
      reason: "Tumpah saat grinding",
    });
    assert.equal(reported.status, "pending");
    assert.equal(coffee.quantity, coffeeBefore); // belum berkurang sebelum disetujui

    reviewAdminWaste(ownerSession, reported.id, { status: "approved" });
    assert.equal(coffee.quantity, coffeeBefore - 100);

    // 4. Verifikasi PIN 6 digit Head Barista (246810) diterima, PIN Barista (135790) ditolak
    const auth = verifySupervisorPin("246810");
    assert.equal(auth.role, "head_barista");
    assert.throws(
      () => verifySupervisorPin("135790"),
      (err: { status?: number }) => err.status === 403,
    );

    // 5. Best Seller terekspos di /api/v1/menu
    const menu = await getV1Menu();
    const ksga = menu.products.find((p) => p.id === IDS.p1) as
      | (typeof menu.products)[number] & { is_best_seller?: boolean }
      | undefined;
    assert.equal(ksga?.is_best_seller, true);
  });
});
