import type { ReactNode } from 'react';
import { Dialog } from './Dialog';

export function ConfirmDialog(props: {
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog title={props.title} onClose={props.onCancel}>
      <div className="mb-5 text-sm text-slate-700">{props.message}</div>
      <div className="flex justify-end gap-2">
        <button type="button" className="btn-secondary" onClick={props.onCancel}>
          Hủy
        </button>
        <button
          type="button"
          disabled={props.busy}
          className={props.danger ? 'btn-danger' : 'btn-primary'}
          onClick={props.onConfirm}
        >
          {props.confirmLabel ?? 'Xác nhận'}
        </button>
      </div>
    </Dialog>
  );
}
