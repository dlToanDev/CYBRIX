import { X } from 'lucide-react';
import { type ReactNode, useEffect, useId } from 'react';

export function Drawer({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const id = useId();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-black/50 backdrop-blur-xs transition-opacity"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className={`h-full w-full ${wide ? 'max-w-4xl' : 'max-w-xl'} overflow-y-auto border-l border-[var(--line)] bg-[var(--surface)] p-6 text-[var(--ink)] shadow-xl sm:p-8`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-white/[0.06]">
          <h2 id={id} className="text-xl font-semibold text-slate-900 dark:text-zinc-100">
            {title}
          </h2>
          <button type="button" className="btn-secondary !p-1.5" onClick={onClose} aria-label="Đóng">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
        {children}
      </aside>
    </div>
  );
}
