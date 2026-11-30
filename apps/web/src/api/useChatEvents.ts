import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { API_BASE } from './client';
import { useAuth } from '../auth/AuthProvider';

export function useChatEvents(enabled = true) {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [connected, setConnected] = useState(false);
  useEffect(() => {
    if (!enabled || !user || typeof EventSource === 'undefined') return;
    const source = new EventSource(`${API_BASE}/chat/stream`, { withCredentials: true });
    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);
    const receive = (event: MessageEvent) => {
      let sessionId: string;
      try {
        sessionId = JSON.parse(event.data).sessionId;
      } catch {
        return;
      }
      if (typeof sessionId !== 'string') return;
      void qc.invalidateQueries({ queryKey: ['chat-inbox', user.id] });
      void qc.invalidateQueries({ queryKey: ['chat-unread', user.id] });
      void qc.invalidateQueries({ queryKey: ['floor-plan', user.id] });
      void qc.invalidateQueries({ queryKey: ['chat-messages', user.id, sessionId] });
      void qc.invalidateQueries({ queryKey: ['client-current', user.id] });
    };
    source.addEventListener('chat.updated', receive);
    return () => {
      source.removeEventListener('chat.updated', receive);
      source.close();
    };
  }, [enabled, user?.id, qc]);
  return { connected: enabled && connected };
}
