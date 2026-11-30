import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import type { ClientState } from '../chat/types';

export function useClientHeartbeat(enabled: boolean, sessionId?: string) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [online, setOnline] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    if (!enabled || user?.role !== 'CUSTOMER') {
      setOnline(false);
      setError('');
      return;
    }
    let stopped = false;
    let pending = false;
    const controller = new AbortController();
    const pulse = async () => {
      if (stopped || pending) return;
      pending = true;
      try {
        const state = await apiFetch<ClientState>('/client/heartbeat', {
          method: 'POST',
          signal: controller.signal,
        });
        if (!stopped) {
          qc.setQueryData(['client-current', user.id], state);
          setOnline(state.online);
          setError('');
        }
      } catch (cause) {
        if (!stopped) {
          setOnline(false);
          setError(cause instanceof ApiError ? cause.message : 'Không kết nối được máy chủ');
          void qc.invalidateQueries({ queryKey: ['client-current', user.id] });
        }
      } finally {
        pending = false;
      }
    };
    void pulse();
    const timer = setInterval(() => void pulse(), 10_000);
    return () => {
      stopped = true;
      clearInterval(timer);
      controller.abort();
    };
  }, [enabled, sessionId, user?.id, user?.role, qc]);
  return { online: enabled && online, error };
}
