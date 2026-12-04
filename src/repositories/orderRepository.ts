import { db } from "@/lib/db";
import type {
  OrderItemView,
  OrderStatus,
  OrderType,
  OrderView,
  PaymentMethod,
  PaymentStatus,
  Quote,
} from "@/types";

export interface NewOrder {
  code: string;
  customerName: string;
  whatsapp: string;
  orderType: OrderType;
  tableNumber: string | null;
  pickupTime: string | null;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  status: OrderStatus;
  quote: Quote;
}

interface OrderRow {
  code: string;
  customer_name: string;
  whatsapp: string;
  order_type: OrderType;
  table_number: string | null;
  pickup_time: string | null;
  payment_method: PaymentMethod;
  payment_status: PaymentStatus;
  status: OrderStatus;
  subtotal: number;
  discount: number;
  total: number;
  created_at: Date;
  items: {
    product_name: string;
    quantity: number;
    unit_price: number;
    temperature: string;
    sugar: string;
    toppings: string[];
  }[];
}

const SELECT_ORDERS = `
  SELECT o.*,
    COALESCE((
      SELECT json_agg(json_build_object(
        'product_name', i.product_name, 'quantity', i.quantity,
        'unit_price', i.unit_price, 'temperature', i.temperature,
        'sugar', i.sugar, 'toppings', i.toppings) ORDER BY i.id)
      FROM order_items i WHERE i.order_id = o.id
    ), '[]'::json) AS items
  FROM orders o
`;

const toOrderView = (row: OrderRow): OrderView => ({
  code: row.code,
  customerName: row.customer_name,
  whatsapp: row.whatsapp,
  orderType: row.order_type,
  tableNumber: row.table_number,
  pickupTime: row.pickup_time,
  paymentMethod: row.payment_method,
  paymentStatus: row.payment_status,
  status: row.status,
  subtotal: row.subtotal,
  discount: row.discount,
  total: row.total,
  createdAt: row.created_at.toISOString(),
  items: row.items.map(
    (item): OrderItemView => ({
      productName: item.product_name,
      quantity: item.quantity,
      unitPrice: item.unit_price,
      temperature: item.temperature,
      sugar: item.sugar,
      toppings: item.toppings,
    }),
  ),
});

export async function createOrderWithItems(order: NewOrder): Promise<void> {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: number }>(
      `INSERT INTO orders
        (code, customer_name, whatsapp, order_type, table_number, pickup_time,
         payment_method, payment_status, status, promo_code, subtotal, discount, total)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       RETURNING id`,
      [
        order.code,
        order.customerName,
        order.whatsapp,
        order.orderType,
        order.tableNumber,
        order.pickupTime,
        order.paymentMethod,
        order.paymentStatus,
        order.status,
        order.quote.promoCode,
        order.quote.subtotal,
        order.quote.discount,
        order.quote.total,
      ],
    );
    const orderId = rows[0].id;
    for (const line of order.quote.lines) {
      await client.query(
        `INSERT INTO order_items
          (order_id, product_id, product_name, quantity, unit_price, temperature, sugar, toppings)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [
          orderId,
          line.productId,
          line.productName,
          line.quantity,
          line.unitPrice,
          line.temperature,
          line.sugar,
          line.toppings,
        ],
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

export async function findOrdersByCodes(codes: string[]): Promise<OrderView[]> {
  const { rows } = await db.query<OrderRow>(
    `${SELECT_ORDERS} WHERE o.code = ANY($1::text[]) ORDER BY o.created_at DESC`,
    [codes],
  );
  return rows.map(toOrderView);
}

export async function findOrdersByStatuses(
  statuses: OrderStatus[],
): Promise<OrderView[]> {
  const { rows } = await db.query<OrderRow>(
    `${SELECT_ORDERS} WHERE o.status = ANY($1::text[]) ORDER BY o.created_at ASC`,
    [statuses],
  );
  return rows.map(toOrderView);
}

export async function findOrderStatus(
  code: string,
): Promise<OrderStatus | null> {
  const { rows } = await db.query<{ status: OrderStatus }>(
    "SELECT status FROM orders WHERE code = $1",
    [code],
  );
  return rows[0]?.status ?? null;
}

export async function updateOrderStatus(
  code: string,
  status: OrderStatus,
  paymentStatus?: PaymentStatus,
): Promise<void> {
  await db.query(
    `UPDATE orders SET status = $2, payment_status = COALESCE($3, payment_status)
     WHERE code = $1`,
    [code, status, paymentStatus ?? null],
  );
}
