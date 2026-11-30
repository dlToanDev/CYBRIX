import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Megaphone, Pencil, Plus, Power } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ApiError, apiFetch } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { Dialog } from '../../components/Dialog';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { formatLocal } from '../../lib/format';
import { announcementStatus, scheduleInput, scheduleIso, type Announcement } from './types';
import { PosterPreview } from '../../components/ClubMedia';

export function AnnouncementsPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [editing, setEditing] = useState<Announcement | 'new' | null>(null);
  const queryKey = ['announcements', 'manage', user?.id];
  const list = useQuery({
    queryKey,
    queryFn: () => apiFetch<Announcement[]>('/announcements'),
    refetchInterval: 10_000,
  });
  const toggle = useMutation({
    mutationFn: (item: Announcement) =>
      apiFetch(`/announcements/${item.id}/enabled`, {
        method: 'PATCH',
        json: { enabled: !item.enabled, version: item.version },
      }),
    onSettled: () => qc.invalidateQueries({ queryKey: ['announcements'] }),
  });
  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="workspace-heading">Thông báo ưu đãi</h1>
          <p className="mt-1 max-w-2xl text-xs leading-relaxed text-slate-500">
            Tạo thông báo hiện trên màn hình khách, bật/tắt và hẹn giờ hiển thị. Khách bấm X để đóng từng
            thông báo.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <PosterPreview item="offers" label="Xem mẫu ưu đãi" />
          <button className="btn-primary" onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" />
            Tạo thông báo
          </button>
        </div>
      </div>
      <p className="rounded-xl bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-800 dark:text-amber-300">
        Lịch dùng giờ Việt Nam (UTC+7). Bỏ trống thời gian để hiển thị ngay hoặc không giới hạn ngày kết thúc.
        Mỗi lần lưu hoặc bật lại sẽ gửi một lượt mới, kể cả tới khách đã đóng lượt trước.
      </p>
      {toggle.isError && <ErrorState error={toggle.error} />}
      {list.isPending ? (
        <LoadingState />
      ) : list.isError ? (
        <ErrorState error={list.error} onRetry={() => void list.refetch()} />
      ) : !list.data.length ? (
        <EmptyState message="Chưa có thông báo ưu đãi" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {list.data.map((item) => (
            <article key={item.id} className="workspace-panel flex flex-col p-5">
              <div className="flex items-start gap-3">
                <Megaphone className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
                <h2 className="min-w-0 flex-1 break-words font-semibold">{item.title}</h2>
                <span className="shrink-0 rounded-full bg-slate-500/10 px-2 py-1 text-xs">
                  {announcementStatus(item)}
                </span>
              </div>
              <p className="my-4 flex-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-500">
                {item.content}
              </p>
              <dl className="space-y-1 text-xs text-slate-500">
                <div>
                  Bắt đầu: <span>{item.startsAt ? formatLocal(item.startsAt) : 'Ngay khi bật'}</span>
                </div>
                <div>
                  Kết thúc: <span>{item.endsAt ? formatLocal(item.endsAt) : 'Không giới hạn'}</span>
                </div>
              </dl>
              <div className="mt-4 flex justify-end gap-2 border-t border-[var(--line)] pt-3">
                <button
                  className="btn-secondary text-xs"
                  disabled={toggle.isPending}
                  onClick={() => setEditing(item)}
                  aria-label={`Sửa ${item.title}`}
                >
                  <Pencil className="h-4 w-4" />
                  Sửa nội dung & lịch
                </button>
                <button
                  className="btn-secondary text-xs"
                  disabled={toggle.isPending}
                  onClick={() => toggle.mutate(item)}
                  aria-label={`${item.enabled ? 'Tắt' : 'Bật'} ${item.title}`}
                >
                  <Power className="h-4 w-4" />
                  {item.enabled ? 'Tắt thông báo' : 'Bật thông báo'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
      {editing && (
        <AnnouncementDialog
          key={editing === 'new' ? 'new' : `${editing.id}-${editing.version}`}
          item={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}

function AnnouncementDialog({ item, onClose }: { item?: Announcement; onClose: () => void }) {
  const qc = useQueryClient();
  const [title, setTitle] = useState(item?.title ?? '');
  const [content, setContent] = useState(item?.content ?? '');
  const [enabled, setEnabled] = useState(item?.enabled ?? false);
  const [start, setStart] = useState(scheduleInput(item?.startsAt));
  const [end, setEnd] = useState(scheduleInput(item?.endsAt));
  const invalidSchedule = !!(start && end && end <= start);
  const save = useMutation({
    mutationFn: () =>
      apiFetch(item ? `/announcements/${item.id}` : '/announcements', {
        method: item ? 'PUT' : 'POST',
        json: {
          title: title.trim(),
          content: content.trim(),
          enabled,
          startsAt: scheduleIso(start),
          endsAt: scheduleIso(end),
          ...(item ? { version: item.version } : {}),
        },
      }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['announcements'] });
      onClose();
    },
    onError: () => {
      void qc.invalidateQueries({ queryKey: ['announcements'] });
    },
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!save.isPending && title.trim() && content.trim() && !invalidSchedule) save.mutate();
  }
  return (
    <Dialog
      title={item ? 'Sửa thông báo ưu đãi' : 'Tạo thông báo ưu đãi'}
      onClose={() => {
        if (!save.isPending) onClose();
      }}
    >
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={save.isPending} className="space-y-4">
          <label className="block text-xs font-medium">
            Tiêu đề
            <input
              className="input mt-2"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              maxLength={120}
            />
          </label>
          <label className="block text-xs font-medium">
            Nội dung ưu đãi
            <textarea
              className="input mt-2"
              rows={5}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              required
              maxLength={4000}
            />
          </label>
          <label className="block text-xs font-medium">
            Bắt đầu (giờ Việt Nam)
            <input
              className="input mt-2"
              type="datetime-local"
              value={start}
              onChange={(e) => setStart(e.target.value)}
            />
          </label>
          <label className="block text-xs font-medium">
            Kết thúc (giờ Việt Nam)
            <input
              className="input mt-2"
              type="datetime-local"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
            />
          </label>
          {invalidSchedule && (
            <p role="alert" className="field-error">
              Thời gian kết thúc phải sau thời gian bắt đầu.
            </p>
          )}
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} />
            Bật thông báo theo lịch này
          </label>
        </fieldset>
        {save.isError && (
          <p role="alert" className="field-error">
            {save.error instanceof ApiError ? save.error.message : 'Không lưu được thông báo, hãy thử lại'}
          </p>
        )}
        <div className="flex justify-end gap-2 border-t border-[var(--line)] pt-3">
          <button type="button" className="btn-secondary" disabled={save.isPending} onClick={onClose}>
            Hủy
          </button>
          <button
            className="btn-primary"
            disabled={save.isPending || invalidSchedule || !title.trim() || !content.trim()}
          >
            {save.isPending ? 'Đang lưu…' : 'Lưu thông báo'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
