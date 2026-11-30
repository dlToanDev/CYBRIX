import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '../client';
import { useAuth } from '../../auth/AuthProvider';
import type { Customer, DashboardSummary, FloorPlan, GamingSession, Page, Payment, PricingRule, Station, Zone } from '../types';

export const qk = {
  floor: ['floor-plan'] as const,
  dashboard: ['dashboard'] as const,
  zones: ['zones'] as const,
  stations: ['stations'] as const,
  pricing: (zoneId?: string) => ['pricing', zoneId ?? 'all'] as const,
  customers: (q: string, page: number) => ['customers', q, page] as const,
  sessions: (status: string, page: number) => ['sessions', status, page] as const,
  payments: (status: string) => ['payments', status] as const,
};

export const useFloorPlan = () => {
  const { user } = useAuth();
  return useQuery({ queryKey: [...qk.floor, user?.id], queryFn: () => apiFetch<FloorPlan>('/floor-plan'), refetchInterval: 5000 });
};
export const useDashboard = () => useQuery({ queryKey: qk.dashboard, queryFn: () => apiFetch<DashboardSummary>('/dashboard/summary') });
export const useZones = () => useQuery({ queryKey: qk.zones, queryFn: () => apiFetch<Zone[]>('/zones') });
export const useStations = () => useQuery({ queryKey: qk.stations, queryFn: () => apiFetch<Station[]>('/stations') });
export const usePricingRules = (zoneId?: string) =>
  useQuery({ queryKey: qk.pricing(zoneId), queryFn: () => apiFetch<PricingRule[]>(`/pricing-rules${zoneId ? `?zoneId=${zoneId}` : ''}`) });
export const useCustomers = (q: string, page = 1, limit = 20) =>
  useQuery({
    queryKey: qk.customers(q, page),
    queryFn: () => apiFetch<Page<Customer>>(`/customers?${new URLSearchParams({ ...(q ? { q } : {}), page: String(page), limit: String(limit) })}`),
  });
export const useSessions = (status: string, page = 1) =>
  useQuery({ queryKey: qk.sessions(status, page), queryFn: () => apiFetch<Page<GamingSession>>(`/gaming-sessions?status=${status}&page=${page}&limit=20`) });
export const usePayments = (status: string) =>
  useQuery({ queryKey: qk.payments(status), queryFn: () => apiFetch<Page<Payment>>(`/payments?status=${status}&limit=50`) });

/** Giá đang hiệu lực tại thời điểm `at` trong danh sách rule của một zone. */
export function effectiveRule(rules: PricingRule[] | undefined, at = new Date()): PricingRule | undefined {
  return rules?.find((r) => new Date(r.startsAt) <= at && (!r.endsAt || new Date(r.endsAt) > at));
}
