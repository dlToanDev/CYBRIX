import { Table } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { EVENT_NAMES, percent, RULE_NAMES, shortDay, type Metrics, type Severity } from './experiment-model';

export const SEVERITY_COLORS: Record<Severity, string> = {
  INFO: '#3b82f6',
  LOW: '#14b8a6',
  MEDIUM: '#f59e0b',
  HIGH: '#f97316',
  CRITICAL: '#e11d48',
};

export function ChartCard({
  title,
  description,
  columns,
  rows,
  children,
}: {
  title: string;
  description: string;
  columns?: string[];
  rows?: (string | number)[][];
  children: ReactNode;
}) {
  const [table, setTable] = useState(false);
  return (
    <article className="min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-white/[0.08] dark:bg-[var(--surface)] sm:p-6">
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold text-slate-900 dark:text-zinc-100">{title}</h2>
          <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-zinc-400">{description}</p>
        </div>
        {columns && rows && (
          <button
            type="button"
            className="btn-secondary !min-h-10 !px-3 !text-sm"
            aria-label={`${table ? 'Xem biểu đồ' : 'Xem dạng bảng'}: ${title}`}
            onClick={() => setTable(!table)}
          >
            <Table className="h-4 w-4" /> {table ? 'Biểu đồ' : 'Dạng bảng'}
          </button>
        )}
      </div>
      {table && columns && rows ? (
        <div className="max-h-[480px] overflow-auto">
          <table aria-label={`Bảng ${title}`} className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-slate-100 dark:bg-zinc-800">
              <tr>
                {columns.map((column) => (
                  <th key={column} className="whitespace-nowrap p-3 font-semibold">
                    {column}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className="border-b border-slate-100 dark:border-white/[0.06]">
                  {row.map((cell, j) => (
                    <td key={j} className="whitespace-nowrap p-3 tabular-nums">
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        children
      )}
    </article>
  );
}

export function DailyChart({
  data,
  mode,
}: {
  data: { day: string; count: number; anomaly?: number }[];
  mode: 'line' | 'bar';
}) {
  const gradient = `daily-${useId().replace(/:/g, '')}`;
  const max = Math.max(1, ...data.map((day) => day.count));
  const x = (i: number) => 44 + (i / Math.max(1, data.length - 1)) * 550;
  const y = (count: number) => 210 - (count / max) * 175;
  const points = data.map((day, i) => `${x(i)},${y(day.count)}`).join(' ');
  const area = data.length
    ? `M ${x(0)} 210 L ${data.map((day, i) => `${x(i)} ${y(day.count)}`).join(' L ')} L ${x(data.length - 1)} 210 Z`
    : '';
  return (
    <div className="overflow-x-auto pb-1">
      <svg
        viewBox="0 0 640 260"
        className="min-w-[560px] w-full"
        role="img"
        aria-label="Biểu đồ số sự kiện theo ngày Việt Nam"
      >
        <defs>
          <linearGradient id={gradient} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity=".28" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity=".02" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3, 4].map((i) => (
          <g key={i}>
            <line
              x1="44"
              y1={210 - i * 43.75}
              x2="610"
              y2={210 - i * 43.75}
              stroke="currentColor"
              className="text-slate-200 dark:text-zinc-700"
              strokeDasharray="4 5"
            />
            <text
              x="34"
              y={215 - i * 43.75}
              textAnchor="end"
              fill="currentColor"
              className="text-slate-500 dark:text-zinc-400"
              fontSize="14"
            >
              {Math.round((max * i) / 4)}
            </text>
          </g>
        ))}
        {mode === 'line' ? (
          <>
            <path d={area} fill={`url(#${gradient})`} />
            <polyline points={points} fill="none" stroke="#3b82f6" strokeWidth="3" strokeLinejoin="round" />
          </>
        ) : null}
        {data.map((day, i) => (
          <g key={day.day}>
            {mode === 'line' ? (
              <circle cx={x(i)} cy={y(day.count)} r="5" fill="#3b82f6" stroke="white" strokeWidth="2">
                <title>
                  {day.day}: {day.count} sự kiện{day.anomaly === undefined ? '' : `, ${day.anomaly} có nhãn bất thường`}
                </title>
              </circle>
            ) : (
              <rect
                x={x(i) - 15}
                y={y(day.count)}
                width="30"
                height={210 - y(day.count)}
                rx="5"
                fill="#3b82f6"
              >
                <title>
                  {day.day}: {day.count} sự kiện
                </title>
              </rect>
            )}
            <text
              x={x(i)}
              y={y(day.count) - 13}
              textAnchor="middle"
              fill="currentColor"
              className="text-slate-700 dark:text-zinc-200"
              fontSize="14"
              fontWeight="600"
            >
              {day.count}
            </text>
            {(data.length <= 10 || i % Math.ceil(data.length / 8) === 0 || i === data.length - 1) && (
              <text
                x={x(i)}
                y="242"
                textAnchor="middle"
                fill="currentColor"
                className="text-slate-500 dark:text-zinc-400"
                fontSize="14"
              >
                {shortDay(day.day)}
              </text>
            )}
          </g>
        ))}
      </svg>
    </div>
  );
}

export function SeverityChart({ data }: { data: { name: Severity; count: number }[] }) {
  const total = data.reduce((sum, row) => sum + row.count, 0);
  const circumference = 2 * Math.PI * 62;
  let offset = 0;
  return (
    <div className="flex flex-wrap items-center justify-center gap-8">
      <div className="relative h-44 w-44 shrink-0">
        <svg
          viewBox="0 0 176 176"
          className="h-full w-full -rotate-90"
          role="img"
          aria-label="Biểu đồ vành khuyên mức độ sự kiện"
        >
          <circle
            cx="88"
            cy="88"
            r="62"
            fill="none"
            strokeWidth="21"
            className="stroke-slate-100 dark:stroke-zinc-800"
          />
          {data.map((row) => {
            const length = total ? (row.count / total) * circumference : 0;
            const start = offset;
            offset += length;
            return (
              <circle
                key={row.name}
                cx="88"
                cy="88"
                r="62"
                fill="none"
                stroke={SEVERITY_COLORS[row.name]}
                strokeWidth="21"
                strokeDasharray={`${length} ${circumference - length}`}
                strokeDashoffset={-start}
              >
                <title>
                  {row.name}: {row.count}
                </title>
              </circle>
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <strong className="text-3xl tabular-nums">{total.toLocaleString('vi-VN')}</strong>
          <span className="mt-1 text-sm text-slate-500 dark:text-zinc-400">sự kiện</span>
        </div>
      </div>
      <div className="min-w-[180px] flex-1 space-y-3">
        {data.map((row) => (
          <div key={row.name} className="flex items-center justify-between gap-5 text-sm">
            <span className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: SEVERITY_COLORS[row.name] }} />
              {row.name}
            </span>
            <span className="tabular-nums">
              <strong>{row.count}</strong>
              <span className="ml-2 text-slate-500 dark:text-zinc-400">
                {percent(total ? row.count / total : 0)}
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function EventTypeChart({
  data,
  onSelect,
}: {
  data: { name: string; count: number }[];
  onSelect: (type: string) => void;
}) {
  const max = Math.max(1, ...data.map((row) => row.count));
  return (
    <div className="space-y-3">
      {data.map((row) => (
        <button
          key={row.name}
          type="button"
          onClick={() => onSelect(row.name)}
          title={`${row.name} · Bấm để lọc`}
          aria-label={`Lọc loại ${row.name}`}
          className="group block w-full rounded-lg text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500"
        >
          <span className="mb-1.5 flex items-center justify-between gap-3 text-sm">
            <span className="truncate text-slate-600 group-hover:text-blue-600 dark:text-zinc-300">
              {EVENT_NAMES[row.name] ?? row.name}
            </span>
            <strong className="tabular-nums">{row.count}</strong>
          </span>
          <span className="block h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
            <span
              className="block h-full rounded-full bg-blue-500 transition-all duration-300 group-hover:bg-cyan-500"
              style={{ width: `${(row.count / max) * 100}%` }}
            />
          </span>
        </button>
      ))}
    </div>
  );
}

export function Heatmap({ data }: { data: { day: string; hours: number[] }[] }) {
  const max = Math.max(1, ...data.flatMap((row) => row.hours));
  return (
    <>
      <div className="overflow-x-auto pb-2">
        <table
          className="w-full min-w-[760px] border-separate border-spacing-1 text-sm"
          aria-label="Bản đồ nhiệt ngày và giờ"
        >
          <thead>
            <tr>
              <th className="w-16 text-left font-medium text-slate-500 dark:text-zinc-400">Ngày</th>
              {Array.from({ length: 24 }, (_, h) => (
                <th key={h} className="min-w-6 pb-2 font-normal text-slate-500 dark:text-zinc-400">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row.day}>
                <th className="pr-2 text-left font-medium tabular-nums">{shortDay(row.day)}</th>
                {row.hours.map((count, hour) => (
                  <td
                    key={hour}
                    className="h-8 rounded"
                    style={{
                      backgroundColor: `rgba(59,130,246,${count ? 0.18 + (0.82 * count) / max : 0.045})`,
                    }}
                    title={`${shortDay(row.day)}, ${hour}:00 · ${count} sự kiện`}
                    aria-label={`${row.day} ${hour}:00: ${count} sự kiện`}
                  />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500 dark:text-zinc-400">
        <span>Giờ Việt Nam · rê chuột vào ô để xem số lượng</span>
        <span className="flex items-center gap-2">
          Ít{' '}
          {[0.08, 0.25, 0.5, 0.75, 1].map((v) => (
            <span
              key={v}
              className="h-3 w-5 rounded-sm"
              style={{ backgroundColor: `rgba(59,130,246,${v})` }}
            />
          ))}{' '}
          Nhiều
        </span>
      </div>
    </>
  );
}

export function RuleMetricsChart({ metrics }: { metrics: Record<string, Metrics> }) {
  const series = [
    { key: 'precision', label: 'Precision', color: '#14b8a6' },
    { key: 'recall', label: 'Recall', color: '#3b82f6' },
    { key: 'f1', label: 'F1', color: '#f59e0b' },
  ] as const;
  return (
    <>
      <div className="mb-4 flex flex-wrap justify-center gap-5 text-sm">
        {series.map((s) => (
          <span key={s.key} className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
      <div className="overflow-x-auto">
        <div className="grid min-w-[600px] grid-cols-5 gap-5">
          {Object.entries(metrics).map(([rule, values]) => (
            <div key={rule} className="min-w-0">
              <div className="flex h-48 items-end justify-center gap-1.5 border-b border-slate-200 pt-6 dark:border-zinc-700">
                {series.map((s) => (
                  <div
                    key={s.key}
                    className="relative w-6 rounded-t"
                    style={{ height: `${(values[s.key] ?? 0) * 100}%`, backgroundColor: s.color }}
                    title={`${s.label}: ${percent(values[s.key])}`}
                  >
                    <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-sm tabular-nums">
                      {values[s.key] === null ? '—' : Math.round((values[s.key] ?? 0) * 100)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-3 text-center text-sm leading-5 text-slate-600 dark:text-zinc-300">
                {RULE_NAMES[rule] ?? rule}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
