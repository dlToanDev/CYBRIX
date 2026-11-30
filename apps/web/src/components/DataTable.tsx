import type { ReactNode } from 'react';

export interface Column<T> {
  header: string;
  cell: (row: T) => ReactNode;
  className?: string;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  caption,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (r: T) => string;
  caption?: string;
}) {
  return (
    <div className="workspace-panel overflow-hidden">
      <div className="overflow-x-auto">
        <table className="workspace-table min-w-full text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>
              {columns.map((c) => (
                <th key={c.header} scope="col" className="px-4 py-3">
                  {c.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs dark:divide-white/[0.04]">
            {rows.map((r) => (
              <tr
                key={rowKey(r)}
                className="transition-colors hover:bg-slate-50/60 dark:hover:bg-white/[0.02]"
              >
                {columns.map((c) => (
                  <td key={c.header} className={c.className ?? 'px-4 py-3 text-slate-700 dark:text-zinc-300'}>
                    {c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
