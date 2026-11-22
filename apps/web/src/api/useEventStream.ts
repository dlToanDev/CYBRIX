import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { API_BASE } from './client';

const INVALIDATE: Record<string, string[][]> = {
  'station.updated': [['floor-plan'], ['dashboard'], ['sessions'], ['payments']],
  'seat.updated': [['floor-plan'], ['seat-states'], ['cameras']],
  'alert.created': [['dashboard'], ['alerts']],
  'alert.updated': [['dashboard'], ['alerts']],
};

/** SSE → invalidate query tương ứng. Trả `connected` để hiện banner khi mất kết nối (EventSource tự reconnect). */
export function useEventStream(enabled = true): { connected: boolean } {
  const qc = useQueryClient();
  const [connected, setConnected] = useState(true);
  useEffect(() => {
    if (!enabled || typeof EventSource === 'undefined') return;
    const es = new EventSource(`${API_BASE}/stream`, { withCredentials: true });
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false);
    const handlers = Object.entries(INVALIDATE).map(([type, keys]) => {
      const h = () => keys.forEach((queryKey) => void qc.invalidateQueries({ queryKey }));
      es.addEventListener(type, h);
      return [type, h] as const;
    });
    return () => {
      handlers.forEach(([type, h]) => es.removeEventListener(type, h));
      es.close();
    };
  }, [enabled, qc]);
  return { connected };
}
