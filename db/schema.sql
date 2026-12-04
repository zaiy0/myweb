CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS categories (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL UNIQUE,
  sort_order INT  NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id  UUID    NOT NULL REFERENCES categories(id),
  name         TEXT    NOT NULL UNIQUE,
  description  TEXT    NOT NULL DEFAULT '',
  base_price   INT     NOT NULL CHECK (base_price >= 0),
  image_url    TEXT,
  is_featured  BOOLEAN NOT NULL DEFAULT FALSE,
  is_available BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS option_groups (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name        TEXT    NOT NULL UNIQUE,
  type        TEXT    NOT NULL CHECK (type IN ('single', 'multi')),
  is_required BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order  INT     NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS option_items (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  group_id    UUID    NOT NULL REFERENCES option_groups(id) ON DELETE CASCADE,
  label       TEXT    NOT NULL,
  price_delta INT     NOT NULL DEFAULT 0 CHECK (price_delta >= 0),
  is_default  BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order  INT     NOT NULL DEFAULT 0,
  UNIQUE (group_id, label)
);

CREATE TABLE IF NOT EXISTS product_option_groups (
  product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  group_id   UUID NOT NULL REFERENCES option_groups(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, group_id)
);

CREATE TABLE IF NOT EXISTS promos (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code          TEXT    NOT NULL UNIQUE,
  discount_type TEXT    NOT NULL CHECK (discount_type IN ('PERCENT', 'FIXED')),
  value         INT     NOT NULL CHECK (value > 0),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS orders (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_no        TEXT NOT NULL UNIQUE,
  tracking_token  TEXT NOT NULL,
  idempotency_key TEXT UNIQUE,
  customer_name   TEXT NOT NULL,
  customer_phone  TEXT NOT NULL,
  order_type      TEXT NOT NULL CHECK (order_type IN ('pickup', 'dine_in')),
  table_no        TEXT,
  pickup_time     TEXT,
  note            TEXT NOT NULL DEFAULT '',
  payment_method  TEXT NOT NULL CHECK (payment_method IN ('qris', 'cash')),
  payment_status  TEXT NOT NULL CHECK (payment_status IN ('pending', 'paid', 'failed', 'expired')),
  status          TEXT NOT NULL CHECK (status IN
                    ('pending_payment', 'paid', 'preparing', 'ready', 'completed', 'cancelled')),
  promo_code      TEXT,
  subtotal        INT  NOT NULL CHECK (subtotal >= 0),
  discount        INT  NOT NULL DEFAULT 0 CHECK (discount >= 0),
  total           INT  NOT NULL CHECK (total >= 0),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     UUID  NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id   UUID  NOT NULL REFERENCES products(id),
  product_name TEXT  NOT NULL,
  qty          INT   NOT NULL CHECK (qty > 0),
  unit_price   INT   NOT NULL CHECK (unit_price >= 0),
  line_total   INT   NOT NULL CHECK (line_total >= 0),
  options_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  note         TEXT  NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_order_no ON orders(order_no);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
