CREATE TYPE "MenuCategory" AS ENUM ('FOOD', 'DRINK', 'OTHER');
CREATE TYPE "ServiceOrderStatus" AS ENUM ('PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED', 'CANCELLED');

CREATE TABLE menu_items (
  id UUID PRIMARY KEY,
  code VARCHAR(16) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL CHECK (length(btrim(name)) > 0),
  description VARCHAR(500) NOT NULL DEFAULT '',
  category "MenuCategory" NOT NULL,
  price_vnd INTEGER NOT NULL CHECK (price_vnd BETWEEN 1 AND 1000000),
  available BOOLEAN NOT NULL DEFAULT true,
  active BOOLEAN NOT NULL DEFAULT true,
  version INTEGER NOT NULL DEFAULT 0 CHECK (version >= 0),
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX menu_items_active_category_name_idx ON menu_items(active, category, name);

CREATE TABLE service_orders (
  id UUID PRIMARY KEY,
  number SERIAL NOT NULL UNIQUE,
  session_id UUID NOT NULL REFERENCES gaming_sessions(id),
  customer_name VARCHAR(100) NOT NULL,
  station_code VARCHAR(32) NOT NULL,
  status "ServiceOrderStatus" NOT NULL DEFAULT 'PENDING',
  note VARCHAR(500) NOT NULL DEFAULT '',
  cancellation_reason VARCHAR(300),
  total_vnd BIGINT NOT NULL CHECK (total_vnd > 0),
  paid_at TIMESTAMPTZ(3),
  paid_by UUID REFERENCES users(id),
  version INTEGER NOT NULL DEFAULT 0 CHECK (version >= 0),
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((paid_at IS NULL AND paid_by IS NULL) OR (paid_at IS NOT NULL AND paid_by IS NOT NULL AND status = 'SERVED'))
);
CREATE INDEX service_orders_status_created_at_idx ON service_orders(status, created_at);
CREATE INDEX service_orders_session_id_created_at_idx ON service_orders(session_id, created_at);
CREATE INDEX service_orders_paid_at_idx ON service_orders(paid_at);

CREATE TABLE service_order_items (
  id UUID PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES service_orders(id),
  menu_item_id UUID NOT NULL REFERENCES menu_items(id),
  name VARCHAR(100) NOT NULL,
  unit_price_vnd INTEGER NOT NULL CHECK (unit_price_vnd BETWEEN 1 AND 1000000),
  quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  UNIQUE(order_id, menu_item_id)
);

INSERT INTO permissions (id, code, description) VALUES
  (gen_random_uuid(), 'menu.manage', 'Quản lý thực đơn đồ ăn, nước uống và dịch vụ khác'),
  (gen_random_uuid(), 'orders.manage', 'Nhận và xử lý đơn gọi món tại máy')
ON CONFLICT (code) DO NOTHING;
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code IN ('ADMIN', 'STAFF') AND p.code IN ('menu.manage', 'orders.manage')
ON CONFLICT DO NOTHING;
