ALTER TYPE "PaymentMethod" ADD VALUE 'BANK_QR';

CREATE TABLE bank_qr_settings (
  id TEXT PRIMARY KEY DEFAULT 'default' CHECK (id = 'default'),
  enabled BOOLEAN NOT NULL DEFAULT false,
  bank_bin VARCHAR(6) NOT NULL CHECK (bank_bin ~ '^[0-9]{6}$'),
  bank_name VARCHAR(100) NOT NULL,
  account_number VARCHAR(19) NOT NULL CHECK (account_number ~ '^[A-Za-z0-9]{4,19}$'),
  account_name VARCHAR(50) NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_by TEXT NOT NULL,
  updated_at TIMESTAMPTZ(3) NOT NULL
);

CREATE TABLE qr_transfers (
  id UUID PRIMARY KEY,
  reference VARCHAR(25) NOT NULL UNIQUE,
  kind VARCHAR(10) NOT NULL CHECK (kind IN ('TOP_UP', 'SESSION')),
  customer_id UUID REFERENCES customers(id),
  payment_id UUID REFERENCES payments(id),
  amount_vnd BIGINT NOT NULL CHECK (amount_vnd > 0 AND amount_vnd <= 9999999999999),
  status VARCHAR(10) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'CONFIRMED', 'CANCELLED')),
  bank_bin VARCHAR(6) NOT NULL,
  bank_name VARCHAR(100) NOT NULL,
  account_number VARCHAR(19) NOT NULL,
  account_name VARCHAR(50) NOT NULL,
  bank_reference VARCHAR(100) UNIQUE,
  created_by TEXT NOT NULL,
  confirmed_by TEXT,
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  confirmed_at TIMESTAMPTZ(3),
  CONSTRAINT qr_transfer_target CHECK (
    (kind = 'TOP_UP' AND customer_id IS NOT NULL AND payment_id IS NULL) OR
    (kind = 'SESSION' AND payment_id IS NOT NULL)
  )
);
CREATE INDEX qr_transfers_status_created_at_idx ON qr_transfers(status, created_at);
CREATE INDEX qr_transfers_payment_id_idx ON qr_transfers(payment_id);
CREATE UNIQUE INDEX qr_transfers_pending_payment_key ON qr_transfers(payment_id) WHERE status = 'PENDING';

INSERT INTO permissions (id, code, description)
VALUES (gen_random_uuid(), 'payments.settings.manage', 'Cấu hình tài khoản nhận thanh toán QR')
ON CONFLICT (code) DO NOTHING;
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code = 'ADMIN' AND p.code = 'payments.settings.manage'
ON CONFLICT DO NOTHING;
