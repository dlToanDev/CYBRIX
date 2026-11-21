# ERD chi tiết

Ký hiệu: **PK**, **FK**, **UK** (unique), **IX** (index), **CK** (check). Bảng gắn phase tạo ra.

```mermaid
erDiagram
  ROLES ||--o{ USERS : assigns
  ROLES ||--o{ ROLE_PERMISSIONS : has
  PERMISSIONS ||--o{ ROLE_PERMISSIONS : granted
  USERS ||--o{ AUTH_SESSIONS : opens
  USERS |o--o| CUSTOMERS : portal
  ZONES ||--o{ STATIONS : contains
  ZONES ||--o{ SEATS : contains
  ZONES ||--o{ PRICING_RULES : prices
  STATIONS |o--o| SEATS : maps
  STATIONS ||--o{ GAMING_SESSIONS : hosts
  CUSTOMERS |o--o{ GAMING_SESSIONS : uses
  CUSTOMERS ||--|| WALLET_ACCOUNTS : owns
  WALLET_ACCOUNTS ||--o{ WALLET_TRANSACTIONS : records
  GAMING_SESSIONS ||--o{ PAYMENTS : settles
  CAMERAS ||--o{ CAMERA_SEAT_REGIONS : defines
  SEATS ||--o{ CAMERA_SEAT_REGIONS : observed_by
  SEATS ||--o{ SEAT_OBSERVATIONS : observed_as
  SEATS ||--o| SEAT_CURRENT_STATES : current
  ANOMALY_RESULTS |o--o{ SECURITY_ALERTS : triggers
  SECURITY_ALERTS ||--o{ ALERT_STATUS_HISTORY : history

  USERS {
    uuid id PK
    citext username UK
    text email UK "nullable"
    text password_hash "argon2id"
    uuid role_id FK
    enum status "ACTIVE|LOCKED"
    int failed_login_count
    timestamptz locked_until
  }
  AUTH_SESSIONS {
    uuid id PK
    char64 token_hash UK
    uuid user_id FK
    char64 csrf_token_hash
    timestamptz last_seen_at
    timestamptz expires_at
    timestamptz revoked_at
  }
  SERVICE_TOKENS {
    uuid id PK
    text name UK
    char64 token_hash UK
    text_arr scopes
    timestamptz revoked_at
  }
  SYSTEM_EVENTS {
    bigint id PK
    text event_id UK
    text event_type "IX(event_type, occurred_at)"
    enum severity
    enum source
    text actor_id
    text entity_type
    text entity_id
    text request_id
    timestamptz occurred_at "IX(occurred_at, id)"
    jsonb metadata "redacted"
  }
  AUDIT_LOGS {
    bigint id PK
    text actor_id
    text action
    text entity_type
    text entity_id
    jsonb before_redacted
    jsonb after_redacted
    timestamptz occurred_at
  }
  ZONES {
    uuid id PK
    text code UK
    text name
  }
  STATIONS {
    uuid id PK
    uuid zone_id FK
    text code UK
    enum maintenance_status "NORMAL|MAINTENANCE"
    int position
  }
  SEATS {
    uuid id PK
    text code UK
    uuid zone_id FK
    uuid station_id FK "UK nullable"
  }
  PRICING_RULES {
    uuid id PK
    uuid zone_id FK
    int price_per_hour_vnd "CK > 0"
    timestamptz starts_at "EXCLUDE overlap per zone"
    timestamptz ends_at
  }
  CUSTOMERS {
    uuid id PK
    uuid user_id FK "UK nullable"
    text display_name
    text phone
    bool is_simulated
  }
  WALLET_ACCOUNTS {
    uuid id PK
    uuid customer_id FK "UK"
    bigint balance_vnd "CK >= 0"
    int version
  }
  WALLET_TRANSACTIONS {
    uuid id PK
    uuid wallet_id FK
    enum type "TOP_UP|SESSION_CHARGE|REFUND|ADJUSTMENT"
    bigint amount_vnd "CK <> 0"
    bigint balance_after_vnd "CK >= 0"
    text idempotency_key UK
    text actor_id
  }
  GAMING_SESSIONS {
    uuid id PK
    uuid station_id FK "UK partial WHERE status IN (ACTIVE,PAUSED)"
    uuid customer_id FK "nullable"
    enum status "ACTIVE|PAUSED|ENDED|CANCELLED"
    timestamptz started_at
    timestamptz ended_at
    int price_snapshot_vnd
    int active_seconds
    bigint total_amount_vnd
    enum payment_status
  }
  PAYMENTS {
    uuid id PK
    uuid session_id FK
    enum method "WALLET|CASH|DEFERRED"
    bigint amount_vnd "CK > 0"
    enum status "PENDING|CONFIRMED|FAILED|REFUNDED"
    uuid confirmed_by
  }
  IDEMPOTENCY_RECORDS {
    text scope PK
    text key PK
    char64 request_hash
    int response_status
    jsonb response_body
  }
  CAMERAS {
    uuid id PK
    text code UK
    enum source_type
    text source_ref_encrypted
    enum health "OK|STALE|UNKNOWN"
    timestamptz last_seen_at
  }
  CAMERA_SEAT_REGIONS {
    uuid id PK
    uuid camera_id FK "UK(camera_id, seat_id)"
    uuid seat_id FK
    jsonb polygon
  }
  SEAT_OBSERVATIONS {
    bigint id PK
    text event_id UK
    uuid camera_id FK
    uuid seat_id FK "IX(seat_id, observed_at)"
    enum occupancy "EMPTY|OCCUPIED|UNKNOWN"
    numeric confidence
    timestamptz observed_at
    bool is_stale
  }
  SEAT_CURRENT_STATES {
    uuid seat_id PK
    enum occupancy
    timestamptz last_observed_at
    timestamptz occupied_since
  }
  ANOMALY_RESULTS {
    uuid id PK
    text rule_id
    text group_key
    text_arr source_event_ids
    jsonb evidence
    text idempotency_key UK
  }
  SECURITY_ALERTS {
    uuid id PK
    text alert_key UK
    enum category "SECURITY|OPERATIONAL"
    enum status "OPEN|INVESTIGATING|RESOLVED|FALSE_POSITIVE"
    uuid anomaly_id FK
    text resolution_note
  }
  ALERT_STATUS_HISTORY {
    bigint id PK
    uuid alert_id FK
    enum from_status
    enum to_status
    text note
  }
  SCRIPT_RUNS {
    uuid id PK
    text script_name
    text run_key UK
    enum status
    int processed_count
  }
```

**Trigger append-only (`forbid_mutation`)**: `audit_logs`, `system_events`, `wallet_transactions`, `alert_status_history`.
**Phase tạo bảng:** Phase 1 — roles…audit_logs; Phase 2 — zones…idempotency_records; Phase 3 — cameras…seat_current_states, security_alerts, alert_status_history; Phase 4 — script_runs; Phase 5 — anomaly_results.
