# System context & actor boundary

```mermaid
flowchart TB
  subgraph Humans[Người dùng]
    Admin
    Staff
    Customer
  end
  subgraph Services[Tác nhân dịch vụ — service token]
    Vision[Camera AI Service]
    Worker[Automation Worker]
    Analytics[Analytics Service]
  end
  subgraph Boundary[CyberGuard]
    Web[Web UI]
    API[API]
    DB[(PostgreSQL)]
  end
  Admin --> Web
  Staff --> Web
  Customer --> Web
  Web --> API --> DB
  Vision -->|seat:observe| API
  Worker -->|events:read, automation:write, anomaly:write| API
  Analytics -->|events:read, anomaly:write| API
  Agent[PC Agent — P2, ngoài MVP]:::off -.-> API
  Bank[Cổng thanh toán — ngoài MVP]:::off -.-> API
  classDef off stroke-dasharray: 4 4,color:#888
```
