CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS categories (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name       TEXT NOT NULL UNIQUE,
  sort_order INT  NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS products (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id      UUID    NOT NULL REFERENCES categories(id),
  name             TEXT    NOT NULL UNIQUE,
  description      TEXT    NOT NULL DEFAULT '',
  base_price       INT     NOT NULL CHECK (base_price >= 0),
  image_url        TEXT,
  is_featured      BOOLEAN NOT NULL DEFAULT FALSE,
  is_available     BOOLEAN NOT NULL DEFAULT TRUE,
  is_promo         BOOLEAN NOT NULL DEFAULT FALSE,
  discount_percent INT     NOT NULL DEFAULT 0 CHECK (discount_percent >= 0 AND discount_percent <= 100),
  cost_price       INT     NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  deleted_at       TIMESTAMPTZ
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

CREATE TABLE IF NOT EXISTS staff_users (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  role          TEXT NOT NULL CHECK (role IN ('owner', 'head_barista', 'barista', 'kasir')),
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  password_hash TEXT NOT NULL,
  pin_hash      TEXT NOT NULL,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shifts (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cashier_id    TEXT NOT NULL DEFAULT '',
  cashier_name  TEXT NOT NULL,
  opened_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at     TIMESTAMPTZ,
  opening_cash  INT NOT NULL DEFAULT 0 CHECK (opening_cash >= 0),
  expected_cash INT NOT NULL DEFAULT 0 CHECK (expected_cash >= 0),
  physical_cash INT CHECK (physical_cash >= 0),
  cash_diff     INT,
  note          TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS orders (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_no         TEXT NOT NULL UNIQUE,
  tracking_token   TEXT NOT NULL,
  source           TEXT NOT NULL DEFAULT 'web' CHECK (source IN ('web', 'pos')),
  shift_id         UUID REFERENCES shifts(id),
  idempotency_key  TEXT UNIQUE,
  idempotency_hash TEXT,
  customer_name    TEXT NOT NULL,
  customer_phone   TEXT NOT NULL,
  order_type       TEXT NOT NULL CHECK (order_type IN ('pickup', 'dine_in')),
  table_no         TEXT,
  pickup_time      TEXT,
  note             TEXT NOT NULL DEFAULT '',
  payment_method   TEXT NOT NULL CHECK (payment_method IN ('qris', 'cash')),
  payment_status   TEXT NOT NULL CHECK (payment_status IN ('pending', 'paid', 'failed', 'expired', 'refunded')),
  status           TEXT NOT NULL CHECK (status IN ('pending_payment', 'paid', 'preparing', 'completed', 'cancelled')),
  cash_received    INT,
  change_due       INT,
  confirmed_by     TEXT,
  prepared_by      TEXT,
  paid_at          TIMESTAMPTZ,
  cancel_json      JSONB,
  promo_code       TEXT,
  subtotal         INT NOT NULL CHECK (subtotal >= 0),
  discount         INT NOT NULL DEFAULT 0 CHECK (discount >= 0),
  total            INT NOT NULL CHECK (total >= 0),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id      UUID  NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id    UUID  NOT NULL REFERENCES products(id),
  product_name  TEXT  NOT NULL,
  qty           INT   NOT NULL CHECK (qty > 0),
  unit_price    INT   NOT NULL CHECK (unit_price >= 0),
  cost_snapshot INT   NOT NULL DEFAULT 0 CHECK (cost_snapshot >= 0),
  line_total    INT   NOT NULL CHECK (line_total >= 0),
  options_json  JSONB NOT NULL DEFAULT '[]'::jsonb,
  note          TEXT  NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS ingredients (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key           TEXT NOT NULL UNIQUE,
  name          TEXT NOT NULL,
  unit          TEXT NOT NULL,
  cost_per_unit DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (cost_per_unit >= 0),
  current_stock DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (current_stock >= 0),
  min_stock     DOUBLE PRECISION NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_recipes (
  product_id    UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  ingredient_id UUID NOT NULL REFERENCES ingredients(id) ON DELETE CASCADE,
  qty           DOUBLE PRECISION NOT NULL CHECK (qty > 0),
  PRIMARY KEY (product_id, ingredient_id)
);

CREATE TABLE IF NOT EXISTS waste_logs (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ingredient_id UUID NOT NULL REFERENCES ingredients(id),
  qty           DOUBLE PRECISION NOT NULL CHECK (qty > 0),
  reason        TEXT NOT NULL,
  reported_by   TEXT NOT NULL,
  status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_order_no ON orders(order_no);
CREATE INDEX IF NOT EXISTS idx_orders_shift_id ON orders(shift_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_shifts_opened_at ON shifts(opened_at);
CREATE INDEX IF NOT EXISTS idx_waste_logs_status ON waste_logs(status);
