import { AlertTriangle } from 'lucide-react';
import { useState } from 'react';
import { apiFetch } from '../../api/client';
import { useAuth } from '../../auth/AuthProvider';
import { Dialog } from '../../components/Dialog';
import { Drawer } from '../../components/Drawer';
import { StatusBadge } from '../../components/StatusBadge';
import { formatLocal } from '../../lib/format';

export interface AlertHistory {
  id: string;
  fromStatus: string | null;
  toStatus: string;
  actorId: string;
  note: string | null;
  at: string;
}

export interface SecurityAlert {
  id: string;
  alertKey: string;
  category: 'SECURITY' | 'OPERATIONAL';
  type: string;
  severity: string;
  status: 'OPEN' | 'INVESTIGATING' | 'RESOLVED' | 'FALSE_POSITIVE';
  summary: string;
  evidence: any;
  assignedTo?: string | null;
  resolutionNote?: string | null;
  resolvedBy?: string | null;
  resolvedAt?: string | null;
  createdAt: string;
  updatedAt: string;
  history?: AlertHistory[];
}

export function AlertDetailDrawer({
  alert,
  onClose,
  onStatusUpdated,
}: {
  alert: SecurityAlert;
  onClose: () => void;
  onStatusUpdated?: () => void;
}) {
  const { can } = useAuth();
  const [modalStatus, setModalStatus] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const canManage =
    alert.category === 'SECURITY'
      ? can('alerts.security.manage')
      : can('alerts.operational.manage');

  const handleQuickTransition = async (toStatus: string) => {
    setIsSubmitting(true);
    setErrorMsg('');
    try {
      await apiFetch(`/security-alerts/${alert.id}`, {
        method: 'PATCH',
        json: { status: toStatus },
      });
      onStatusUpdated?.();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Không thể chuyển trạng thái');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleModalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalStatus) return;
    if (note.trim().length < 10) {
      setErrorMsg('Ghi chú xử lý phải có ít nhất 10 ký tự');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');
    try {
      await apiFetch(`/security-alerts/${alert.id}`, {
        method: 'PATCH',
        json: { status: modalStatus, note: note.trim() },
      });
      setModalStatus(null);
      setNote('');
      onStatusUpdated?.();
      onClose();
    } catch (err: any) {
      setErrorMsg(err.message || 'Lỗi khi cập nhật trạng thái');
    } finally {
      setIsSubmitting(false);
    }
  };

  const evidenceEvents = alert.evidence?.events || [];

  return (
    <Drawer title="Chi tiết cảnh báo" onClose={onClose}>
      <div className="space-y-3.5 text-xs text-slate-700 dark:text-zinc-300">
        <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 p-2.5 font-medium text-amber-900 dark:border-amber-900/40 dark:bg-amber-950/20 dark:text-amber-300">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>Cảnh báo là dấu hiệu cần kiểm tra, không phải kết luận gian lận.</span>
        </div>

        {errorMsg && (
          <div role="alert" className="rounded-md bg-rose-50 p-2.5 font-medium text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">
            {errorMsg}
          </div>
        )}

        {/* Summary Card */}
        <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-3 dark:border-white/[0.07] dark:bg-zinc-900/50">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
            Tiêu đề
          </div>
          <div className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-zinc-100">
            {alert.summary}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-2 dark:border-white/[0.04] dark:bg-zinc-900/40">
            <span className="text-slate-400 dark:text-zinc-500">Danh mục: </span>
            <span className="font-semibold text-slate-900 dark:text-zinc-100">{alert.category}</span>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-2 dark:border-white/[0.04] dark:bg-zinc-900/40">
            <span className="text-slate-400 dark:text-zinc-500">Mức độ: </span>
            <span className="font-semibold text-slate-900 dark:text-zinc-100">{alert.severity}</span>
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-2 dark:border-white/[0.04] dark:bg-zinc-900/40">
            <span className="text-slate-400 dark:text-zinc-500">Trạng thái: </span>
            <StatusBadge status={alert.status} />
          </div>
          <div className="rounded-lg border border-slate-100 bg-slate-50/50 p-2 dark:border-white/[0.04] dark:bg-zinc-900/40">
            <span className="text-slate-400 dark:text-zinc-500">Loại: </span>
            <span className="font-mono">{alert.type}</span>
          </div>
          <div className="col-span-2 rounded-lg border border-slate-100 bg-slate-50/50 p-2 dark:border-white/[0.04] dark:bg-zinc-900/40">
            <span className="text-slate-400 dark:text-zinc-500">Thời gian tạo: </span>
            <span className="font-mono">{formatLocal(alert.createdAt)}</span>
          </div>
        </div>

        {alert.resolutionNote && (
          <div className="rounded-lg border border-slate-200/80 bg-slate-50/70 p-2.5 text-xs dark:border-white/[0.07] dark:bg-zinc-900/50">
            <div className="font-semibold text-slate-700 dark:text-zinc-300">Ghi chú giải quyết:</div>
            <div className="mt-0.5 text-slate-600 dark:text-zinc-400">{alert.resolutionNote}</div>
            {alert.resolvedBy && (
              <div className="mt-1 text-xs text-slate-400 dark:text-zinc-500">
                Bởi: {alert.resolvedBy} lúc {alert.resolvedAt ? formatLocal(alert.resolvedAt) : ''}
              </div>
            )}
          </div>
        )}

        {/* Transition Buttons */}
        {canManage ? (
          <div className="border-t border-slate-100 pt-3 dark:border-white/[0.06]">
            <div className="mb-2 text-xs font-semibold text-slate-600 dark:text-zinc-400">
              Thao tác trạng thái:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {alert.status === 'OPEN' && (
                <>
                  <button
                    type="button"
                    className="btn-primary !py-1 !px-2.5 !text-xs font-medium"
                    disabled={isSubmitting}
                    onClick={() => void handleQuickTransition('INVESTIGATING')}
                  >
                    Bắt đầu điều tra
                  </button>
                  <button
                    type="button"
                    className="btn-secondary !py-1 !px-2.5 !text-xs font-medium"
                    disabled={isSubmitting}
                    onClick={() => {
                      setModalStatus('RESOLVED');
                      setNote('');
                      setErrorMsg('');
                    }}
                  >
                    Đã giải quyết
                  </button>
                  <button
                    type="button"
                    className="btn-secondary !py-1 !px-2.5 !text-xs font-medium text-slate-500"
                    disabled={isSubmitting}
                    onClick={() => {
                      setModalStatus('FALSE_POSITIVE');
                      setNote('');
                      setErrorMsg('');
                    }}
                  >
                    Báo động giả
                  </button>
                </>
              )}

              {alert.status === 'INVESTIGATING' && (
                <>
                  <button
                    type="button"
                    className="btn-secondary !py-1 !px-2.5 !text-xs font-medium"
                    disabled={isSubmitting}
                    onClick={() => void handleQuickTransition('OPEN')}
                  >
                    Mở lại (OPEN)
                  </button>
                  <button
                    type="button"
                    className="btn-primary !py-1 !px-2.5 !text-xs font-medium"
                    disabled={isSubmitting}
                    onClick={() => {
                      setModalStatus('RESOLVED');
                      setNote('');
                      setErrorMsg('');
                    }}
                  >
                    Đã giải quyết
                  </button>
                  <button
                    type="button"
                    className="btn-secondary !py-1 !px-2.5 !text-xs font-medium text-slate-500"
                    disabled={isSubmitting}
                    onClick={() => {
                      setModalStatus('FALSE_POSITIVE');
                      setNote('');
                      setErrorMsg('');
                    }}
                  >
                    Báo động giả
                  </button>
                </>
              )}

              {['RESOLVED', 'FALSE_POSITIVE'].includes(alert.status) && (
                <div className="text-xs text-slate-400 italic">
                  Cảnh báo đã kết thúc xử lý ({alert.status}). Không thể thay đổi.
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-lg bg-slate-100 p-2.5 text-xs italic text-slate-500 dark:bg-zinc-800/60 dark:text-zinc-400">
            Bạn chỉ có quyền xem cảnh báo này, không có quyền chuyển trạng thái.
          </div>
        )}

        {/* Evidence Events */}
        {evidenceEvents.length > 0 && (
          <div className="border-t border-slate-100 pt-3 dark:border-white/[0.06]">
            <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-zinc-300">
              Sự kiện liên quan ({evidenceEvents.length}):
            </div>
            <div className="max-h-36 space-y-1 overflow-y-auto text-xs">
              {evidenceEvents.map((ev: any, idx: number) => (
                <div
                  key={ev.eventId || idx}
                  className="rounded-md border border-slate-200/70 bg-slate-50/70 p-2 dark:border-white/[0.06] dark:bg-zinc-900/40"
                >
                  <div className="font-mono font-medium text-slate-900 dark:text-zinc-100">
                    {ev.eventType}
                  </div>
                  <div className="text-xs text-slate-400 dark:text-zinc-500">
                    {formatLocal(ev.occurredAt)} · {ev.severity}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* History */}
        {alert.history && alert.history.length > 0 && (
          <div className="border-t border-slate-100 pt-3 dark:border-white/[0.06]">
            <div className="mb-2 text-xs font-semibold text-slate-700 dark:text-zinc-300">
              Lịch sử trạng thái:
            </div>
            <div className="space-y-1.5 text-xs text-slate-600 dark:text-zinc-400">
              {alert.history.map((h) => (
                <div key={h.id} className="border-l-2 border-blue-500/70 pl-2.5">
                  <div>
                    <span className="font-medium text-slate-900 dark:text-zinc-100">
                      {h.fromStatus ? `${h.fromStatus} → ` : ''}
                      {h.toStatus}
                    </span>{' '}
                    <span className="font-mono text-slate-400">({formatLocal(h.at)})</span>
                  </div>
                  {h.note && (
                    <div className="italic text-slate-500 dark:text-zinc-400">
                      "{h.note}"
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Note Modal for RESOLVED or FALSE_POSITIVE */}
      {modalStatus && (
        <Dialog
          title={modalStatus === 'RESOLVED' ? 'Giải quyết cảnh báo' : 'Đánh dấu báo động giả'}
          onClose={() => setModalStatus(null)}
        >
          <form onSubmit={handleModalSubmit} className="space-y-3.5 text-xs">
            <div>
              <label htmlFor="resolution-note" className="label">
                Ghi chú xử lý (tối thiểu 10 ký tự):
              </label>
              <textarea
                id="resolution-note"
                rows={3}
                className="input w-full"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Nhập lý do hoặc kết quả kiểm tra thực tế..."
                required
              />
              <div className="mt-1 font-mono text-xs text-slate-400 dark:text-zinc-500">
                Số ký tự: {note.trim().length} / 10
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
              <button
                type="button"
                className="btn-secondary !py-1.5"
                onClick={() => setModalStatus(null)}
                disabled={isSubmitting}
              >
                Hủy
              </button>
              <button
                type="submit"
                className="btn-primary !py-1.5"
                disabled={isSubmitting || note.trim().length < 10}
              >
                Xác nhận
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </Drawer>
  );
}
