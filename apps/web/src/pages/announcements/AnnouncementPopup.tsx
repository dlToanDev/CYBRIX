import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Megaphone, X } from 'lucide-react';
import { useEffect, useId, useRef } from 'react';
import { apiFetch } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import type { Announcement } from './types';
import { BrandLogo, RoomPhoto } from '../../components/Brand';

export function AnnouncementPopup() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const queryKey = ['announcements', 'active', user?.id];
  const list = useQuery({
    queryKey,
    queryFn: () => apiFetch<Announcement[]>('/announcements/active'),
    enabled: user?.role === 'CUSTOMER',
    refetchInterval: 5000,
    refetchIntervalInBackground: true,
  });
  const item = user?.role === 'CUSTOMER' ? list.data?.[0] : undefined;
  const titleId = useId();
  const contentId = useId();
  const close = useRef<HTMLButtonElement>(null);
  const dismiss = useMutation({
    mutationFn: (notice: Announcement) =>
      apiFetch(`/announcements/${notice.id}/dismiss`, { method: 'POST', json: { version: notice.version } }),
    onSuccess: (_result, notice) => {
      qc.setQueryData<Announcement[]>(queryKey, (old) =>
        old?.filter((n) => n.id !== notice.id || n.version !== notice.version),
      );
    },
    onSettled: () => qc.invalidateQueries({ queryKey }),
  });
  useEffect(() => {
    if (!item) return;
    const previous = document.activeElement;
    close.current?.focus();
    return () => {
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus();
    };
  }, [item?.id, item?.version]);
  if (!item) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={contentId}
        className="workspace-panel max-h-[85vh] w-full max-w-lg overflow-y-auto p-6 text-[var(--ink)] shadow-2xl"
        onKeyDown={(event) => {
          if (event.key === 'Tab') {
            event.preventDefault();
            close.current?.focus();
          }
        }}
      >
        <div className="relative -mx-6 -mt-6 mb-5 h-28 overflow-hidden bg-[#0a1525] text-white">
          <RoomPhoto decorative sizes="512px" className="object-[center_44%] opacity-60" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0a1525] to-transparent" />
          <div className="absolute inset-0 flex items-center px-6">
            <BrandLogo inverse />
          </div>
        </div>
        <div className="mb-5 flex items-start gap-3">
          <div className="rounded-xl border border-brand/15 bg-brand/10 p-3 text-brand">
            <Megaphone className="h-6 w-6" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="mb-1 text-xs font-medium text-brand">Ưu đãi dành cho bạn</p>
            <h2 id={titleId} className="break-words text-xl font-bold">
              {item.title}
            </h2>
          </div>
          <button
            ref={close}
            type="button"
            aria-label="Đóng thông báo ưu đãi"
            disabled={dismiss.isPending}
            onClick={() => dismiss.mutate(item)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-500/10 disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p id={contentId} className="whitespace-pre-wrap break-words text-sm leading-7">
          {item.content}
        </p>
        {dismiss.isError && (
          <p role="alert" className="field-error mt-4">
            Chưa đóng được thông báo. Bấm X để thử lại.
          </p>
        )}
        <div className="mt-6 flex items-center justify-between gap-3 border-t border-[var(--line)] pt-4 text-xs text-slate-500">
          <span>Bấm X sau khi xem để đóng thông báo.</span>
          {(list.data?.length ?? 0) > 1 && (
            <span className="shrink-0">Còn {list.data!.length - 1} thông báo</span>
          )}
        </div>
      </section>
    </div>
  );
}
