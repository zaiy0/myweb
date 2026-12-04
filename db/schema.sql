CREATE TABLE IF NOT EXISTS categories (
  id         SERIAL PRIMARY KEY,
  name       TEXT NOT NULL UNIQUE,
  sort_order INT  NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id           SERIAL PRIMARY KEY,
  category_id  INT     NOT NULL REFERENCES categories(id),
  name         TEXT    NOT NULL UNIQUE,
  description  TEXT    NOT NULL DEFAULT '',
  base_price   INT     NOT NULL CHECK (base_price >= 0),
  is_featured  BOOLEAN NOT NULL DEFAULT FALSE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS options (
  id          SERIAL PRIMARY KEY,
  type        TEXT NOT NULL CHECK (type IN ('TEMPERATURE', 'SUGAR', 'TOPPING')),
  name        TEXT NOT NULL,
  extra_price INT  NOT NULL DEFAULT 0 CHECK (extra_price >= 0),
  UNIQUE (type, name)
);

CREATE TABLE IF NOT EXISTS promos (
  id            SERIAL PRIMARY KEY,
  code          TEXT NOT NULL UNIQUE,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('PERCENT', 'FIXED')),
  value         INT  NOT NULL CHECK (value > 0),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS orders (
  id             SERIAL PRIMARY KEY,
  code           TEXT NOT NULL UNIQUE,
  customer_name  TEXT NOT NULL,
  whatsapp       TEXT NOT NULL,
  order_type     TEXT NOT NULL CHECK (order_type IN ('PICKUP', 'DINE_IN')),
  table_number   TEXT,
  pickup_time    TEXT,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('QRIS', 'CASHIER')),
  payment_status TEXT NOT NULL CHECK (payment_status IN ('PENDING', 'PAID')),
  status         TEXT NOT NULL CHECK (status IN
                   ('PENDING_PAYMENT', 'PAID', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED')),
  promo_code     TEXT,
  subtotal       INT  NOT NULL,
  discount       INT  NOT NULL DEFAULT 0,
  total          INT  NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id           SERIAL PRIMARY KEY,
  order_id     INT  NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id   INT  NOT NULL REFERENCES products(id),
  product_name TEXT NOT NULL,
  quantity     INT  NOT NULL CHECK (quantity > 0),
  unit_price   INT  NOT NULL,
  temperature  TEXT NOT NULL,
  sugar        TEXT NOT NULL,
  toppings     TEXT[] NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
