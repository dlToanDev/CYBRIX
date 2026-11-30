ALTER TABLE gaming_sessions ADD COLUMN chat_activity_at TIMESTAMPTZ(3);
CREATE INDEX gaming_sessions_chat_activity_at_idx ON gaming_sessions(chat_activity_at DESC NULLS LAST);
CREATE TABLE client_connections (
  id UUID PRIMARY KEY,
  session_id UUID NOT NULL UNIQUE REFERENCES gaming_sessions(id),
  auth_session_id UUID UNIQUE REFERENCES auth_sessions(id) ON DELETE SET NULL,
  last_seen_at TIMESTAMPTZ(3) NOT NULL,
  disconnected_at TIMESTAMPTZ(3)
);
CREATE TABLE chat_messages (
  id UUID PRIMARY KEY,
  sequence BIGSERIAL NOT NULL UNIQUE,
  session_id UUID NOT NULL REFERENCES gaming_sessions(id),
  sender_id UUID NOT NULL REFERENCES users(id),
  sender_kind VARCHAR(10) NOT NULL CHECK (sender_kind IN ('CUSTOMER', 'STAFF')),
  sender_name VARCHAR(80) NOT NULL,
  client_message_id UUID NOT NULL,
  content VARCHAR(2000) NOT NULL CHECK (length(btrim(content)) > 0),
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(sender_id, client_message_id)
);
CREATE INDEX chat_messages_session_id_sequence_idx ON chat_messages(session_id, sequence);
CREATE TRIGGER chat_messages_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON chat_messages
  FOR EACH STATEMENT EXECUTE FUNCTION forbid_mutation();
CREATE TABLE chat_reads (
  session_id UUID NOT NULL REFERENCES gaming_sessions(id),
  user_id UUID NOT NULL REFERENCES users(id),
  last_read_sequence BIGINT NOT NULL DEFAULT 0 CHECK (last_read_sequence >= 0),
  PRIMARY KEY(session_id, user_id)
);
INSERT INTO permissions (id, code, description)
VALUES (gen_random_uuid(), 'chat.manage', 'Chat với máy khách và xem lịch sử hỗ trợ') ON CONFLICT (code) DO NOTHING;
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.code IN ('ADMIN', 'STAFF') AND p.code = 'chat.manage' ON CONFLICT DO NOTHING;
