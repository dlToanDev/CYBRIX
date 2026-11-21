export type Occupancy = 'EMPTY' | 'OCCUPIED' | 'UNKNOWN';

export interface FloorStation {
  id: string;
  code: string;
  name: string;
  maintenanceStatus: 'NORMAL' | 'MAINTENANCE';
  session: null | {
    id: string;
    status: 'ACTIVE' | 'PAUSED';
    startedAt: string;
    customerId: string | null;
    customerName: string | null;
    priceSnapshotVnd: number;
    elapsedSeconds: number;
  };
  seat: null | { id: string; code: string; occupancy: Occupancy; confidence: number | null; lastObservedAt: string | null; source: string | null };
}
export interface FloorZone {
  id: string;
  code: string;
  name: string;
  stations: FloorStation[];
}
export interface FloorPlan {
  zones: FloorZone[];
  generatedAt: string;
}

export interface Zone {
  id: string;
  code: string;
  name: string;
}
export interface Station {
  id: string;
  code: string;
  name: string;
  zoneId: string;
  zone: Zone;
  maintenanceStatus: 'NORMAL' | 'MAINTENANCE';
  maintenanceReason: string | null;
  position: number;
  seat: { id: string; code: string } | null;
}
export interface PricingRule {
  id: string;
  zoneId: string;
  pricePerHourVnd: number;
  startsAt: string;
  endsAt: string | null;
  createdBy: string;
  createdAt: string;
}
export interface Customer {
  id: string;
  displayName: string;
  phone: string | null;
  isSimulated: boolean;
  hasPortalAccount: boolean;
  walletId: string | null;
  walletBalanceVnd: number;
  createdAt: string;
}
export interface GamingSession {
  id: string;
  stationId: string;
  station: { id: string; code: string };
  customerId: string | null;
  customerName: string | null;
  status: 'ACTIVE' | 'PAUSED' | 'ENDED' | 'CANCELLED';
  startedAt: string;
  endedAt: string | null;
  priceSnapshotVnd: number;
  activeSeconds: number | null;
  totalAmountVnd: number | null;
  paymentStatus: 'PENDING' | 'CONFIRMED' | null;
}
export interface Payment {
  id: string;
  sessionId: string | null;
  customerId: string | null;
  method: 'WALLET' | 'CASH' | 'DEFERRED';
  status: 'PENDING' | 'CONFIRMED' | 'FAILED' | 'REFUNDED';
  amountVnd: number;
  confirmedAt: string | null;
  createdAt: string;
  stationCode?: string | null;
  customerName?: string | null;
}
export interface SettlementPreview {
  sessionId: string;
  activeSeconds: number;
  priceSnapshotVnd: number;
  estimatedAmountVnd: number;
  walletBalanceVnd?: number;
}
export interface Settlement {
  sessionId: string;
  activeSeconds: number;
  priceSnapshotVnd: number;
  totalAmountVnd: number;
  paymentStatus: 'CONFIRMED' | 'PENDING';
  payment: { id: string; method: string; status: string; amountVnd: number } | null;
  amountDueVnd?: number;
  walletBalanceVnd?: number;
}
export interface DashboardSummary {
  stationsTotal: number;
  sessionsActive: number;
  sessionsPaused: number;
  stationsMaintenance: number;
  revenueTodayVnd: number;
  openAlerts: number;
  isDemoData: boolean;
}
export interface Page<T> {
  items: T[];
  total: number;
  page: number;
}
