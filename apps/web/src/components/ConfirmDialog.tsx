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
      <div className="mb-5 text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
        {props.message}
      </div>
      <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3 dark:border-white/[0.08]">
        <button type="button" className="btn-secondary !text-xs" onClick={props.onCancel}>
          Hủy
        </button>
        <button
          type="button"
          disabled={props.busy}
          className={`${props.danger ? 'btn-danger' : 'btn-primary'} !text-xs`}
          onClick={props.onConfirm}
        >
          {props.confirmLabel ?? 'Xác nhận'}
        </button>
      </div>
    </Dialog>
  );
}
