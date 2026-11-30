export type SeatOccupancy = 'EMPTY' | 'OCCUPIED' | 'UNKNOWN';
export type GamingSessionStatus = 'ACTIVE' | 'PAUSED' | 'ENDED' | 'CANCELLED';
export type MaintenanceStatus = 'NORMAL' | 'MAINTENANCE';
export type SecurityAlertStatus = 'OPEN' | 'INVESTIGATING' | 'RESOLVED' | 'FALSE_POSITIVE';
export type SecurityAlertCategory = 'SECURITY' | 'OPERATIONAL';
export type PaymentStatus = 'PENDING' | 'CONFIRMED' | 'FAILED' | 'REFUNDED';
export type PaymentMethod = 'WALLET' | 'CASH' | 'DEFERRED' | 'BANK_QR';
export type TopUpMethod = 'CASH' | 'DEMO_TRANSFER';
export type MenuCategory = 'FOOD' | 'DRINK' | 'OTHER';
export type ServiceOrderStatus = 'PENDING' | 'CONFIRMED' | 'PREPARING' | 'READY' | 'SERVED' | 'CANCELLED';
export type Severity = 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type EventSource = 'API' | 'VISION' | 'WORKER' | 'ANALYTICS' | 'SIMULATED';
export type ActorType = 'USER' | 'SERVICE' | 'SYSTEM';
export type RoleCode = 'ADMIN' | 'STAFF' | 'CUSTOMER';

export declare const enums: Record<string, string[]>;
export declare const eventTypes: Record<string, { severity: Severity; group: string }>;
export declare const permissions: {
  permissions: Record<string, string>;
  roles: Record<RoleCode, '*' | string[]>;
  serviceScopes: Record<string, string>;
  services: Record<string, string[]>;
};
export declare const rules: Record<string, unknown> & { version: string };
export declare const seatObservationSchema: object;
export declare const systemEventSchema: object;
export declare const anomalyResultSchema: object;
