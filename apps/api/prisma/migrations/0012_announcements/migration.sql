CREATE TABLE announcements (
  id UUID PRIMARY KEY,
  title VARCHAR(120) NOT NULL,
  content VARCHAR(4000) NOT NULL,
  enabled BOOLEAN NOT NULL DEFAULT false,
  starts_at TIMESTAMPTZ(3),
  ends_at TIMESTAMPTZ(3),
  version INTEGER NOT NULL DEFAULT 0 CHECK (version >= 0),
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (starts_at IS NULL OR ends_at IS NULL OR ends_at > starts_at)
);
CREATE TABLE announcement_dismissals (
  announcement_id UUID NOT NULL REFERENCES announcements(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  version INTEGER NOT NULL CHECK (version >= 0),
  dismissed_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (announcement_id, user_id, version)
);
INSERT INTO permissions (id, code, description)
VALUES (gen_random_uuid(), 'announcements.manage', 'Quản lý thông báo ưu đãi và lịch hiển thị')
ON CONFLICT (code) DO NOTHING;
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code IN ('ADMIN', 'STAFF') AND p.code = 'announcements.manage'
ON CONFLICT DO NOTHING;
