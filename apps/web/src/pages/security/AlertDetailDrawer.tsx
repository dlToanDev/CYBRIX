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
      <div className="space-y-4 text-sm">
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-900">
          Cảnh báo là dấu hiệu cần kiểm tra, không phải kết luận gian lận.
        </div>

        {errorMsg && (
          <div role="alert" className="rounded bg-rose-50 p-2 text-rose-700">
            {errorMsg}
          </div>
        )}

        <div className="space-y-1">
          <div className="text-xs font-semibold text-slate-500 uppercase">Tiêu đề</div>
          <div className="font-medium text-slate-800">{alert.summary}</div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <div>
            <span className="text-slate-500">Danh mục: </span>
            <span className="font-semibold">{alert.category}</span>
          </div>
          <div>
            <span className="text-slate-500">Mức độ: </span>
            <span className="font-semibold">{alert.severity}</span>
          </div>
          <div>
            <span className="text-slate-500">Trạng thái: </span>
            <StatusBadge status={alert.status} />
          </div>
          <div>
            <span className="text-slate-500">Loại: </span>
            <span>{alert.type}</span>
          </div>
          <div className="col-span-2">
            <span className="text-slate-500">Thời gian tạo: </span>
            <span>{formatLocal(alert.createdAt)}</span>
          </div>
        </div>

        {alert.resolutionNote && (
          <div className="rounded bg-slate-50 p-2 text-xs">
            <div className="font-semibold text-slate-700">Ghi chú giải quyết:</div>
            <div className="text-slate-600">{alert.resolutionNote}</div>
            {alert.resolvedBy && (
              <div className="mt-1 text-slate-400">
                Bởi: {alert.resolvedBy} lúc {alert.resolvedAt ? formatLocal(alert.resolvedAt) : ''}
              </div>
            )}
          </div>
        )}

        {/* Transition Buttons */}
        {canManage ? (
          <div className="border-t pt-3">
            <div className="mb-2 text-xs font-semibold text-slate-600">Thao tác trạng thái:</div>
            <div className="flex flex-wrap gap-2">
              {alert.status === 'OPEN' && (
                <>
                  <button
                    type="button"
                    className="btn-primary text-xs"
                    disabled={isSubmitting}
                    onClick={() => void handleQuickTransition('INVESTIGATING')}
                  >
                    Bắt đầu điều tra
                  </button>
                  <button
                    type="button"
                    className="btn-secondary text-xs"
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
                    className="btn-secondary text-xs text-slate-600"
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
                    className="btn-secondary text-xs"
                    disabled={isSubmitting}
                    onClick={() => void handleQuickTransition('OPEN')}
                  >
                    Mở lại (OPEN)
                  </button>
                  <button
                    type="button"
                    className="btn-primary text-xs"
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
                    className="btn-secondary text-xs text-slate-600"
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
                <div className="text-xs text-slate-500 italic">
                  Cảnh báo đã kết thúc xử lý ({alert.status}). Không thể thay đổi.
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded bg-slate-100 p-2 text-xs text-slate-600 italic">
            Bạn chỉ có quyền xem cảnh báo này, không có quyền chuyển trạng thái.
          </div>
        )}

        {/* Evidence Events */}
        {evidenceEvents.length > 0 && (
          <div className="border-t pt-3">
            <div className="mb-2 text-xs font-semibold text-slate-700">
              Sự kiện liên quan ({evidenceEvents.length}):
            </div>
            <div className="max-h-40 space-y-1 overflow-y-auto text-xs">
              {evidenceEvents.map((ev: any, idx: number) => (
                <div key={ev.eventId || idx} className="rounded border bg-slate-50 p-1.5">
                  <div className="font-mono text-slate-800">{ev.eventType}</div>
                  <div className="text-slate-500">
                    {formatLocal(ev.occurredAt)} · {ev.severity}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* History */}
        {alert.history && alert.history.length > 0 && (
          <div className="border-t pt-3">
            <div className="mb-2 text-xs font-semibold text-slate-700">Lịch sử trạng thái:</div>
            <div className="space-y-1.5 text-xs text-slate-600">
              {alert.history.map((h) => (
                <div key={h.id} className="border-l-2 border-slate-300 pl-2">
                  <div>
                    <span className="font-medium text-slate-800">
                      {h.fromStatus ? `${h.fromStatus} → ` : ''}
                      {h.toStatus}
                    </span>{' '}
                    <span className="text-slate-400">({formatLocal(h.at)})</span>
                  </div>
                  {h.note && <div className="text-slate-500 italic">"{h.note}"</div>}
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
          <form onSubmit={handleModalSubmit} className="space-y-4">
            <div>
              <label htmlFor="resolution-note" className="mb-1 block text-sm font-medium">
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
              <div className="mt-1 text-xs text-slate-500">
                Số ký tự: {note.trim().length} / 10
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                className="btn-secondary text-sm"
                onClick={() => setModalStatus(null)}
                disabled={isSubmitting}
              >
                Hủy
              </button>
              <button
                type="submit"
                className="btn-primary text-sm"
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
