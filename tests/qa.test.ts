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
import { createV1Order, getV1OrderStatus } from "../src/services/v1OrderService";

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
