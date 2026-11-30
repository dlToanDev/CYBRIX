import type { FloorStation, Occupancy } from '../../api/types';

export type SessionState = 'FREE' | 'ACTIVE' | 'PAUSED' | 'MAINTENANCE';

export function sessionState(s: FloorStation): SessionState {
  if (s.session) return s.session.status;
  return s.maintenanceStatus === 'MAINTENANCE' ? 'MAINTENANCE' : 'FREE';
}
export const SESSION_LABEL: Record<SessionState, string> = {
  FREE: 'Trống',
  ACTIVE: 'Đang chơi',
  PAUSED: 'Tạm dừng',
  MAINTENANCE: 'Bảo trì',
};
export const SESSION_TONE: Record<SessionState, string> = {
  FREE: 'bg-emerald-500/10 text-emerald-700 ring-1 ring-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-400 dark:ring-emerald-500/20',
  ACTIVE: 'bg-brand/10 text-brand ring-1 ring-brand/20',
  PAUSED: 'bg-amber-500/10 text-amber-700 ring-1 ring-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400 dark:ring-amber-500/20',
  MAINTENANCE: 'bg-slate-500/10 text-slate-700 ring-1 ring-slate-500/20 dark:bg-zinc-500/10 dark:text-zinc-400 dark:ring-zinc-500/20',
};
export const SEAT_LABEL: Record<Occupancy, string> = {
  EMPTY: 'Trống',
  OCCUPIED: 'Có người',
  UNKNOWN: 'Chưa rõ',
};
export const SEAT_TONE: Record<Occupancy, string> = {
  EMPTY: 'bg-slate-500/10 text-slate-700 ring-1 ring-slate-500/20 dark:bg-zinc-500/10 dark:text-zinc-400 dark:ring-zinc-500/20',
  OCCUPIED: 'bg-purple-500/10 text-purple-700 ring-1 ring-purple-500/20 dark:bg-purple-500/10 dark:text-purple-300 dark:ring-purple-500/20',
  UNKNOWN: 'bg-yellow-500/10 text-yellow-800 ring-1 ring-yellow-500/20 dark:bg-yellow-500/10 dark:text-yellow-400 dark:ring-yellow-500/20',
};
export const isDemoSource = (src: string | null | undefined) =>
  src === 'SIMULATED' || src === 'VIDEO_DEMO';
