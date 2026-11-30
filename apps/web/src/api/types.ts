export type Occupancy = 'EMPTY' | 'OCCUPIED' | 'UNKNOWN';

export interface FloorStation {
  id: string;
  code: string;
  name: string;
  maintenanceStatus: 'NORMAL' | 'MAINTENANCE';
  notifications?: { unreadMessages: number; pendingOrders: number };
  session: null | {
    id: string;
    status: 'ACTIVE' | 'PAUSED';
    startedAt: string;
    customerId: string | null;
    customerName: string | null;
    priceSnapshotVnd: number;
    elapsedSeconds: number;
  };
  seat: null | { id: string; code: string; occupancy: Occupancy; confidence: number | null; lastObservedAt: string | null; source: string | null; hint?: 'SEAT_EMPTY_WITH_SESSION' | 'SEAT_OCCUPIED_NO_SESSION' | null };
}
export interface FloorZone {
  id: string;
  code: string;
  name: string;
  stations: FloorStation[];
  floorLayout?: Partial<FloorLayout>;
  layoutVersion?: number;
}
export interface FloorPlacement {
  stationId: string;
  row: number;
  column: number;
}
export interface FloorLayout {
  columns: number;
  rows: number;
  placements: FloorPlacement[];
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
  citizenIdMasked?: string | null;
  isSimulated: boolean;
  hasPortalAccount: boolean;
  account?: { username: string; status: 'ACTIVE' | 'LOCKED' } | null;
  walletId: string | null;
  walletBalanceVnd: number;
  createdAt: string;
}
export interface CustomerAccountInfo {
  username: string;
  status: 'ACTIVE' | 'LOCKED';
  createdAt: string;
  passwordChangedAt: string | null;
  lockedUntil: string | null;
  failedLoginCount: number;
  lastLoginAt: string | null;
  activeLoginSessions: number;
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
  method: 'WALLET' | 'CASH' | 'DEFERRED' | 'BANK_QR';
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

export interface Camera {
  id: string; code: string; name: string;
  sourceType: 'VIDEO_FILE' | 'RTSP' | 'SIMULATED';
  sourceRefMasked: string;
  status: 'ACTIVE' | 'DISABLED';
  health: 'OK' | 'STALE' | 'UNKNOWN';
  lastSeenAt: string | null;
}
export interface CameraRegion {
  id: string; cameraId: string; seatId: string; polygon: [number, number][]; seat?: { code: string };
}
export interface SeatState {
  seatId: string; seatCode: string; stationId: string | null; occupancy: Occupancy;
}
export interface ScriptRun {
  id: string; scriptName: string; runKey: string; startedAt: string; finishedAt: string | null;
  status: 'RUNNING' | 'SUCCEEDED' | 'FAILED' | 'SKIPPED';
  processedCount: number; failedCount: number; errorSummary: string | null; host: string;
}
