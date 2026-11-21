import type { FloorStation, Occupancy } from '../../api/types';

export type SessionState = 'FREE' | 'ACTIVE' | 'PAUSED' | 'MAINTENANCE';

export function sessionState(s: FloorStation): SessionState {
  if (s.session) return s.session.status;
  return s.maintenanceStatus === 'MAINTENANCE' ? 'MAINTENANCE' : 'FREE';
}
export const SESSION_LABEL: Record<SessionState, string> = { FREE: 'Trống', ACTIVE: 'Đang chơi', PAUSED: 'Tạm dừng', MAINTENANCE: 'Bảo trì' };
export const SESSION_TONE: Record<SessionState, string> = {
  FREE: 'bg-emerald-100 text-emerald-800',
  ACTIVE: 'bg-sky-100 text-sky-800',
  PAUSED: 'bg-amber-100 text-amber-800',
  MAINTENANCE: 'bg-slate-200 text-slate-700',
};
export const SEAT_LABEL: Record<Occupancy, string> = { EMPTY: 'Trống', OCCUPIED: 'Có người', UNKNOWN: 'Chưa rõ' };
export const SEAT_TONE: Record<Occupancy, string> = {
  EMPTY: 'bg-slate-100 text-slate-700',
  OCCUPIED: 'bg-violet-100 text-violet-800',
  UNKNOWN: 'bg-yellow-50 text-yellow-800 ring-1 ring-yellow-300',
};
export const isDemoSource = (src: string | null | undefined) => src === 'SIMULATED' || src === 'VIDEO_DEMO';
