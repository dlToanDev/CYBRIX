import { useState } from 'react';
import type { AnalyticsOverview } from './AnalyticsPage';
import { ChartCard, DailyChart, EventTypeChart, Heatmap, SeverityChart } from './ExperimentCharts';
import { EVENT_NAMES, percent } from './experiment-model';

export function LiveAnalyticsCharts({
  data,
  onEventType,
  onSource,
}: {
  data: AnalyticsOverview;
  onEventType: (value: string) => void;
  onSource: (value: string) => void;
}) {
  const [mode, setMode] = useState<'line' | 'bar'>('line');
  if (
    !data.eventsByDay ||
    !data.eventsByType ||
    !data.eventsBySeverity ||
    !data.eventsBySource ||
    !data.activityHeatmap
  )
    return null;
  const total = data.totalEvents ?? data.eventsByDay.reduce((sum, day) => sum + day.count, 0);
  const sourceMax = Math.max(1, ...data.eventsBySource.map((row) => row.count));
  const peak = [...data.eventsByDay].sort((a, b) => b.count - a.count)[0];
  return (
    <section aria-label="Biểu đồ log từ cơ sở dữ liệu" className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold">Biểu đồ log vận hành</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            Tổng hợp từ cơ sở dữ liệu theo bộ lọc hiện tại. Bấm thanh sự kiện hoặc nguồn để lọc.
          </p>
        </div>
        <span className="rounded-full bg-blue-500/10 px-4 py-2 text-sm font-medium text-blue-700 dark:text-blue-300">
          {total.toLocaleString('vi-VN')} sự kiện trong khoảng
        </span>
      </div>
      <div className="grid min-w-0 grid-cols-1 items-start gap-5 xl:grid-cols-2">
        <ChartCard
          title="Sự kiện theo ngày"
          description="Xu hướng số log theo ngày Việt Nam; giữ cả các ngày không có sự kiện."
          columns={['Ngày', 'Số sự kiện']}
          rows={data.eventsByDay.map((row) => [row.day, row.count])}
        >
          <div className="mb-3 flex justify-end gap-1" role="group" aria-label="Kiểu biểu đồ log theo ngày">
            <button
              type="button"
              aria-pressed={mode === 'line'}
              className={`rounded-lg px-4 py-2 text-sm ${mode === 'line' ? 'bg-blue-500/10 font-semibold text-blue-600 dark:text-blue-300' : 'text-slate-500 dark:text-zinc-400'}`}
              onClick={() => setMode('line')}
            >
              Đường
            </button>
            <button
              type="button"
              aria-pressed={mode === 'bar'}
              className={`rounded-lg px-4 py-2 text-sm ${mode === 'bar' ? 'bg-blue-500/10 font-semibold text-blue-600 dark:text-blue-300' : 'text-slate-500 dark:text-zinc-400'}`}
              onClick={() => setMode('bar')}
            >
              Cột
            </button>
          </div>
          <DailyChart data={data.eventsByDay} mode={mode} />
          {peak && peak.count > 0 && (
            <p className="mt-3 text-sm text-slate-500 dark:text-zinc-400">
              Ngày nhiều sự kiện nhất:{' '}
              <strong>
                {peak.day.slice(8)}/{peak.day.slice(5, 7)}
              </strong>{' '}
              với <strong>{peak.count}</strong> log.
            </p>
          )}
        </ChartCard>
        <ChartCard
          title="Mức độ của log"
          description="Cơ cấu INFO, LOW, MEDIUM, HIGH và CRITICAL trong tập log đã lọc."
          columns={['Mức độ', 'Số lượng', 'Tỷ lệ']}
          rows={data.eventsBySeverity.map((row) => [
            row.name,
            row.count,
            percent(total ? row.count / total : 0),
          ])}
        >
          <SeverityChart data={data.eventsBySeverity} />
        </ChartCard>
        <ChartCard
          title="Các loại sự kiện"
          description="Chọn một thanh để lọc loại log. Cuộn để xem tất cả loại sự kiện."
          columns={['Mã sự kiện', 'Ý nghĩa', 'Số lượng']}
          rows={data.eventsByType.map((row) => [row.name, EVENT_NAMES[row.name] ?? row.name, row.count])}
        >
          <div className="max-h-[26rem] overflow-y-auto pr-2">
            <EventTypeChart data={data.eventsByType} onSelect={onEventType} />
          </div>
        </ChartCard>
        <ChartCard
          title="Nguồn phát sinh log"
          description="Nguồn SIMULATED là dữ liệu test/mô phỏng đã lưu trong database."
          columns={['Nguồn', 'Số lượng', 'Tỷ lệ']}
          rows={data.eventsBySource.map((row) => [
            row.name,
            row.count,
            percent(total ? row.count / total : 0),
          ])}
        >
          <div className="space-y-6">
            {data.eventsBySource.map((row) => (
              <button
                key={row.name}
                type="button"
                aria-label={`Lọc nguồn ${row.name}`}
                className="block w-full rounded-lg text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500"
                onClick={() => onSource(row.name)}
              >
                <span className="mb-2 flex justify-between gap-4 text-sm">
                  <span className="font-medium">{row.name}</span>
                  <span className="tabular-nums">
                    <strong>{row.count.toLocaleString('vi-VN')}</strong>
                    <span className="ml-2 text-slate-500 dark:text-zinc-400">
                      {percent(total ? row.count / total : 0)}
                    </span>
                  </span>
                </span>
                <span className="block h-4 overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
                  <span
                    className={`block h-full rounded-full ${row.name === 'SIMULATED' ? 'bg-amber-500' : 'bg-teal-500'}`}
                    style={{ width: `${(row.count / sourceMax) * 100}%` }}
                  />
                </span>
              </button>
            ))}
          </div>
          {data.eventsBySource.some((row) => row.name === 'SIMULATED') && (
            <p className="mt-6 rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
              Khoảng đang chọn có log mô phỏng. Chọn nguồn API, VISION, WORKER hoặc ANALYTICS để xem dữ liệu
              từ từng thành phần.
            </p>
          )}
        </ChartCard>
      </div>
      <ChartCard
        title="Hoạt động theo ngày và giờ"
        description="Mỗi ô là số log trong một giờ Việt Nam. Màu đậm hơn biểu thị nhiều hoạt động hơn."
        columns={['Ngày', ...Array.from({ length: 24 }, (_, hour) => `${hour}:00`)]}
        rows={data.activityHeatmap.map((row) => [row.day, ...row.hours])}
      >
        <Heatmap data={data.activityHeatmap} />
      </ChartCard>
    </section>
  );
}
