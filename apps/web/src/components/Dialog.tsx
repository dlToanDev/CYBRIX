import { X } from 'lucide-react';
import { type ReactNode, useEffect, useId } from 'react';

export function Dialog({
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs transition-opacity animate-in fade-in">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        className={`workspace-panel max-h-[90dvh] w-full overflow-y-auto p-5 text-[var(--ink)] shadow-xl sm:p-8 ${wide ? 'max-w-7xl' : 'max-w-xl'}`}
      >
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-white/[0.06]">
          <h2 id={id} className="text-xl font-semibold text-slate-900 dark:text-zinc-100">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="ml-3 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
