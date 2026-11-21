# Sequence — Kết thúc phiên, tính phí, thanh toán (UC-B08/B09/C04/C05)

```mermaid
sequenceDiagram
  autonumber
  actor Staff
  participant Web
  participant API as API · SessionsService
  participant L as LedgerService
  participant DB as PostgreSQL
  Staff->>Web: Kết thúc PC-08, chọn WALLET, xác nhận
  Web->>API: POST /gaming-sessions/:id/end {paymentMethod}<br/>Idempotency-Key
  API->>DB: BEGIN
  API->>DB: idempotency_records(scope,key)?
  alt key đã có, cùng body
    API-->>Web: 200 settlement cũ (replayed)
  end
  API->>DB: SELECT … FROM gaming_sessions WHERE id=$1 FOR UPDATE
  alt status = ENDED
    API-->>Web: 200 settlement đã lưu (không trừ lại)
  end
  API->>API: activeSeconds, fee = ceil(s × giá / 3600)
  API->>L: apply(-fee, SESSION_CHARGE)
  L->>DB: UPDATE wallet_accounts … WHERE balance_vnd - fee >= 0
  alt đủ tiền
    L->>DB: INSERT wallet_transactions
    API->>DB: INSERT payments(WALLET, CONFIRMED)
  else không đủ
    API->>DB: INSERT payments(DEFERRED, PENDING)
  end
  API->>DB: UPDATE gaming_sessions SET status=ENDED, total_amount_vnd…
  API->>DB: INSERT system_events(SESSION_ENDED), audit_logs, idempotency_records
  alt lỗi bất kỳ
    API->>DB: ROLLBACK (phiên vẫn ACTIVE, số dư không đổi)
    API-->>Web: 500 INTERNAL
  end
  API->>DB: COMMIT
  API-)Web: SSE station.updated
  API-->>Web: 200 Settlement
```
