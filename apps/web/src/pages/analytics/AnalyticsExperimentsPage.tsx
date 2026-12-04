import { useQuery } from '@tanstack/react-query';
import { BarChart3, FlaskConical, Play, RefreshCw, RotateCcw, ShieldCheck } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState, ErrorState, LoadingState } from '../../components/States';
import { formatLocal } from '../../lib/format';
import { validateDateRange } from '../../lib/vn-date';
import {
  ChartCard,
  DailyChart,
  EventTypeChart,
  Heatmap,
  RuleMetricsChart,
  SeverityChart,
} from './ExperimentCharts';
import {
  dateBounds,
  EVENT_NAMES,
  LEVELS,
  percent,
  RULE_NAMES,
  shortDay,
  simulateLoginRule,
  summarizeEvents,
  type ExperimentData,
  type ExperimentFilters,
} from './experiment-model';

function Stat({
  label,
  value,
  hint,
  accent = false,
}: {
  label: string;
  value: string | number;
  hint?: string;
  accent?: boolean;
}) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-4 dark:border-white/[0.08] dark:bg-[var(--surface)]">
      <div className="text-sm text-slate-500 dark:text-zinc-400">{label}</div>
      <div
        className={`mt-2 text-3xl font-semibold tabular-nums ${accent ? 'text-blue-600 dark:text-blue-400' : ''}`}
      >
        {typeof value === 'number' ? value.toLocaleString('vi-VN') : value}
      </div>
      {hint && <div className="mt-2 text-sm text-slate-500 dark:text-zinc-400">{hint}</div>}
    </div>
  );
}

export function AnalyticsExperimentsPage() {
  const q = useQuery({
    queryKey: ['analytics', 'synthetic-experiment'],
    queryFn: async (): Promise<ExperimentData> => {
      const response = await fetch('/analytics/experiment.json', { cache: 'no-cache' });
      if (!response.ok) throw new Error('Chưa tải được dữ liệu thực nghiệm. Vui lòng thử lại.');
      const data: ExperimentData = await response.json();
      if (
        data.schemaVersion !== 1 ||
        data.source !== 'SIMULATED' ||
        !Array.isArray(data.events) ||
        !data.events.length ||
        data.baseline?.unit !== 'scenario' ||
        data.isolationForest?.unit !== 'event'
      ) {
        throw new Error('Tập thực nghiệm chưa đúng định dạng. Vui lòng cập nhật dữ liệu.');
      }
      return data;
    },
    retry: false,
  });
  return (
    <section className="w-full min-w-0 max-w-full space-y-6">
      <nav aria-label="Các trang phân tích" className="flex flex-wrap gap-2 text-sm">
        <Link className="btn-secondary !text-sm" to="/analytics">
          <BarChart3 className="h-4 w-4" /> Giám sát hệ thống
        </Link>
        <span
          aria-current="page"
          className="inline-flex items-center gap-2 rounded-lg bg-blue-500/10 px-4 py-2.5 font-medium text-blue-700 dark:text-blue-300"
        >
          <FlaskConical className="h-4 w-4" /> Biểu đồ thực nghiệm
        </span>
      </nav>
      <header className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0b1e35] via-[#103a54] to-[#075b68] p-6 text-white sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-2 rounded-full border border-cyan-200/25 bg-white/10 px-3 py-1 text-sm text-cyan-100">
              <FlaskConical className="h-4 w-4" /> Dữ liệu mô phỏng
            </span>
            <h1 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">
              Biểu đồ & thực nghiệm phát hiện bất thường
            </h1>
            <p className="mt-3 text-base leading-7 text-blue-100">
              Khám phá log, đọc kết quả thuật toán và thử thay đổi ngưỡng phát hiện trên cùng một tập dữ liệu.
            </p>
          </div>
          <button
            type="button"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-4 text-sm font-medium hover:bg-white/20 disabled:opacity-50"
            disabled={q.isFetching}
            onClick={() => void q.refetch()}
          >
            <RefreshCw className={`h-4 w-4 ${q.isFetching ? 'animate-spin' : ''}`} /> Tải lại dữ liệu
          </button>
        </div>
        {q.data && (
          <p className="mt-5 border-t border-white/15 pt-4 text-sm leading-6 text-blue-100">
            Tập {q.data.events.length.toLocaleString('vi-VN')} log mô phỏng có nhãn · Kết quả Python cập nhật{' '}
            {formatLocal(q.data.generatedAt)} · Múi giờ Việt Nam
          </p>
        )}
      </header>
      {q.isPending ? (
        <LoadingState />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <ExperimentContent key={q.data.datasetHash} data={q.data} />
      )}
    </section>
  );
}

function ExperimentContent({ data }: { data: ExperimentData }) {
  const bounds = useMemo(() => dateBounds(data.events), [data.events]);
  const [filter, setFilter] = useState<ExperimentFilters>({ ...bounds, severity: '', eventType: '' });
  const [mode, setMode] = useState<'line' | 'bar'>('line');
  const error = validateDateRange(filter.from, filter.to);
  const summary = useMemo(() => summarizeEvents(data.events, filter), [data.events, filter]);
  const eventTypes = useMemo(
    () => [...new Set(data.events.map((event) => event.type))].sort(),
    [data.events],
  );
  const peak = [...summary.daily].sort((a, b) => b.count - a.count)[0];
  const update = (key: keyof ExperimentFilters, value: string) =>
    setFilter((previous) => ({ ...previous, [key]: value }));
  const overall = data.baseline.overall;
  const forest = data.isolationForest;
  const [tn, fp] = forest.matrix[0];
  const [fn, tp] = forest.matrix[1];
  const matrixMax = Math.max(1, tn, fp, fn, tp);
  const typeName = (name: string) => EVENT_NAMES[name] ?? name;

  return (
    <>
      <section aria-label="Khám phá tập log mô phỏng" className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Khám phá dữ liệu log</h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
              Bộ lọc áp dụng cho các biểu đồ khám phá bên dưới.
            </p>
          </div>
          <span className="text-sm text-slate-500 dark:text-zinc-400">Chọn cột sự kiện để lọc nhanh</span>
        </div>
        <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 dark:border-white/[0.08] dark:bg-[var(--surface)]">
          <label className="min-w-40 flex-1 text-sm font-medium">
            Từ ngày thực nghiệm
            <input
              aria-label="Từ ngày thực nghiệm"
              type="date"
              className="input mt-2 !text-sm"
              value={filter.from}
              onChange={(e) => update('from', e.target.value)}
            />
          </label>
          <label className="min-w-40 flex-1 text-sm font-medium">
            Đến ngày thực nghiệm
            <input
              aria-label="Đến ngày thực nghiệm"
              type="date"
              className="input mt-2 !text-sm"
              value={filter.to}
              onChange={(e) => update('to', e.target.value)}
            />
          </label>
          <label className="min-w-36 flex-1 text-sm font-medium">
            Mức độ sự kiện
            <select
              aria-label="Mức độ sự kiện"
              className="input mt-2 !text-sm"
              value={filter.severity}
              onChange={(e) => update('severity', e.target.value)}
            >
              <option value="">Tất cả mức độ</option>
              {LEVELS.map((level) => (
                <option key={level} value={level}>
                  {level}
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-52 flex-[1.5] text-sm font-medium">
            Loại sự kiện thực nghiệm
            <select
              aria-label="Loại sự kiện thực nghiệm"
              className="input mt-2 !text-sm"
              value={filter.eventType}
              onChange={(e) => update('eventType', e.target.value)}
            >
              <option value="">Tất cả loại sự kiện</option>
              {eventTypes.map((type) => (
                <option key={type} value={type}>
                  {typeName(type)}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="btn-secondary !min-h-11 !text-sm"
            onClick={() => setFilter({ ...bounds, severity: '', eventType: '' })}
          >
            <RotateCcw className="h-4 w-4" /> Toàn bộ mẫu
          </button>
        </div>
        {error ? (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-base text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
          >
            {error}
          </p>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <Stat
                label="Sự kiện trong bộ lọc"
                value={summary.count}
                hint={`Trên ${data.events.length.toLocaleString('vi-VN')} log mô phỏng`}
                accent
              />
              <Stat
                label="Log có nhãn bất thường"
                value={summary.anomalies}
                hint="Nhãn đối chiếu của dataset"
              />
              <Stat label="Loại sự kiện xuất hiện" value={summary.types.length} hint="Nhóm theo event_type" />
              <Stat
                label="Ngày có hoạt động"
                value={summary.daily.filter((day) => day.count > 0).length}
                hint={`${shortDay(filter.from || bounds.from)} – ${shortDay(filter.to || bounds.to)}`}
              />
            </div>
            {!summary.count ? (
              <EmptyState message="Không có log mô phỏng khớp bộ lọc. Chọn Toàn bộ mẫu để xem lại." />
            ) : (
              <>
                <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-2">
                  <div className="min-w-0 space-y-5">
                    <ChartCard
                      title="Xu hướng sự kiện theo ngày"
                      description="Số log theo ngày lịch Việt Nam. Điểm cao cần được đọc cùng ngữ cảnh."
                      columns={['Ngày', 'Sự kiện', 'Log có nhãn bất thường']}
                      rows={summary.daily.map((day) => [day.day, day.count, day.anomaly])}
                    >
                      <div
                        className="mb-3 flex items-center justify-end gap-1 rounded-lg bg-slate-100 p-1 dark:bg-zinc-900"
                        role="group"
                        aria-label="Kiểu biểu đồ theo ngày"
                      >
                        <button
                          type="button"
                          aria-pressed={mode === 'line'}
                          onClick={() => setMode('line')}
                          className={`rounded-md px-4 py-2 text-sm ${mode === 'line' ? 'bg-white font-semibold shadow-sm dark:bg-zinc-700' : 'text-slate-500 dark:text-zinc-400'}`}
                        >
                          Đường
                        </button>
                        <button
                          type="button"
                          aria-pressed={mode === 'bar'}
                          onClick={() => setMode('bar')}
                          className={`rounded-md px-4 py-2 text-sm ${mode === 'bar' ? 'bg-white font-semibold shadow-sm dark:bg-zinc-700' : 'text-slate-500 dark:text-zinc-400'}`}
                        >
                          Cột
                        </button>
                      </div>
                      <DailyChart data={summary.daily} mode={mode} />
                      {peak && (
                        <p className="mt-3 rounded-lg bg-blue-50 p-3 text-sm leading-6 text-blue-800 dark:bg-blue-950/30 dark:text-blue-200">
                          Ngày {shortDay(peak.day)} có nhiều log nhất trong bộ lọc:{' '}
                          <strong>{peak.count}</strong> sự kiện.
                        </p>
                      )}
                    </ChartCard>
                    <ChartCard
                      title="Cơ cấu mức độ sự kiện"
                      description="Severity của log đầu vào; khác với mức độ cảnh báo do luật tạo ra."
                      columns={['Mức độ', 'Số sự kiện', 'Tỷ lệ']}
                      rows={summary.severity.map((row) => [
                        row.name,
                        row.count,
                        percent(row.count / summary.count),
                      ])}
                    >
                      <SeverityChart data={summary.severity} />
                    </ChartCard>
                  </div>
                  <ChartCard
                    title="Phân bố theo loại sự kiện"
                    description="Đếm từng loại log. Bấm vào thanh để tập trung phân tích loại đó."
                    columns={['Loại sự kiện', 'Ý nghĩa', 'Số lượng']}
                    rows={summary.types.map((row) => [row.name, typeName(row.name), row.count])}
                  >
                    <EventTypeChart data={summary.types} onSelect={(type) => update('eventType', type)} />
                  </ChartCard>
                </div>
                <ChartCard
                  title="Bản đồ nhiệt ngày và giờ"
                  description="Màu đậm hơn biểu thị nhiều log hơn, giúp tìm khung thời gian cần xem kỹ."
                  columns={['Ngày', ...Array.from({ length: 24 }, (_, h) => `${h}:00`)]}
                  rows={summary.daily.map((day) => [day.day, ...day.hours])}
                >
                  <Heatmap data={summary.daily} />
                </ChartCard>
              </>
            )}
          </>
        )}
      </section>

      <section
        aria-label="Đánh giá thuật toán trên toàn bộ tập mô phỏng"
        className="space-y-5 border-t border-slate-200 pt-7 dark:border-white/[0.08]"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Kết quả phát hiện theo luật</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-500 dark:text-zinc-400">
              Kết quả Python trên toàn bộ {data.events.length.toLocaleString('vi-VN')} log mô phỏng, không
              theo bộ lọc EDA. Mỗi kịch bản đóng góp tối đa một TP cho luật tương ứng; FP là kết quả không
              khớp kịch bản đúng loại.
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-full bg-teal-500/10 px-3 py-2 text-sm font-medium text-teal-700 dark:text-teal-300">
            <ShieldCheck className="h-4 w-4" /> {overall.tp + overall.fn} kịch bản đối chiếu
          </span>
        </div>
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          <Stat label="Precision" value={percent(overall.precision)} hint="TP / (TP + FP)" accent />
          <Stat label="Recall" value={percent(overall.recall)} hint="TP / (TP + FN)" />
          <Stat label="F1" value={percent(overall.f1)} hint="Cân bằng Precision và Recall" />
          <Stat
            label="Kết quả phát hiện"
            value={overall.candidates}
            hint={`${overall.tp} TP · ${overall.fp} FP · ${overall.fn} FN`}
          />
        </div>
        <ChartCard
          title="Precision, Recall và F1 theo luật"
          description="Năm luật bao phủ sáu dạng bất thường; thay đổi giá và quyền ngoài giờ dùng chung luật."
          columns={['Luật', 'Kịch bản', 'TP', 'FP', 'FN', 'Precision', 'Recall', 'F1']}
          rows={Object.entries(data.baseline.perRule).map(([rule, metric]) => [
            RULE_NAMES[rule] ?? rule,
            metric.scenarios ?? 0,
            metric.tp,
            metric.fp,
            metric.fn,
            percent(metric.precision),
            percent(metric.recall),
            percent(metric.f1),
          ])}
        >
          <RuleMetricsChart metrics={data.baseline.perRule} />
        </ChartCard>
        <LoginExperiment data={data} />
        <ChartCard
          title="Isolation Forest: ma trận nhầm lẫn"
          description={`Đánh giá từng sự kiện · ${forest.features.length} đặc trưng · ${forest.trees} cây · contamination ${percent(forest.contamination)}.`}
          columns={['Nhãn thật', 'Dự đoán bình thường', 'Dự đoán bất thường']}
          rows={[
            ['Bình thường', tn, fp],
            ['Bất thường', fn, tp],
          ]}
        >
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1.1fr]">
            <div>
              <div className="mb-3 text-center text-sm font-medium text-slate-500 dark:text-zinc-400">
                Cột: dự đoán · Hàng: nhãn thật
              </div>
              <div className="grid grid-cols-[80px_1fr_1fr] gap-2 sm:grid-cols-[110px_1fr_1fr]">
                <span />
                <span className="pb-2 text-center text-sm">Bình thường</span>
                <span className="pb-2 text-center text-sm">Bất thường</span>
                {forest.matrix.map((row, i) => (
                  <MatrixRow key={i} row={row} rowIndex={i} max={matrixMax} />
                ))}
              </div>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {[
                  ['Precision', forest.precision],
                  ['Recall', forest.recall],
                  ['F1', forest.f1],
                ].map(([label, value]) => (
                  <div
                    key={String(label)}
                    className="rounded-xl bg-slate-50 p-3 text-center dark:bg-zinc-900"
                  >
                    <div className="text-sm text-slate-500 dark:text-zinc-400">{label}</div>
                    <div className="mt-2 text-xl font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                      {percent(Number(value))}
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-base leading-7">
                Mô hình nhận đúng <strong>{tp}</strong> log bất thường, bỏ sót <strong>{fn}</strong> log và
                báo nhầm <strong>{fp}</strong> log bình thường.
              </p>
              <p className="rounded-xl bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                Mô hình fit và đánh giá trên cùng tập dữ liệu. Kết quả này theo từng log, còn bộ luật theo
                kịch bản; chưa thể so sánh trực tiếp hai bộ chỉ số hoặc suy ra hiệu quả trên dữ liệu thực tế.
              </p>
            </div>
          </div>
        </ChartCard>
      </section>
      <p className="pb-2 text-sm leading-6 text-slate-500 dark:text-zinc-400">
        Đây là khu vực thực nghiệm với dữ liệu mô phỏng. Cảnh báo cần người kiểm tra và xác minh.{' '}
        <Link
          to="/security"
          className="font-medium text-blue-600 underline underline-offset-4 dark:text-blue-400"
        >
          Mở Security để xem cảnh báo hệ thống
        </Link>
        .
      </p>
    </>
  );
}

function MatrixRow({ row, rowIndex, max }: { row: number[]; rowIndex: number; max: number }) {
  const names = ['Bình thường', 'Bất thường'];
  return (
    <>
      <span className="flex items-center text-sm font-medium">{names[rowIndex]}</span>
      {row.map((value, j) => (
        <div
          key={j}
          aria-label={`Nhãn ${names[rowIndex].toLowerCase()}, dự đoán ${names[j].toLowerCase()}: ${value}`}
          className="flex min-h-24 flex-col items-center justify-center rounded-xl p-3"
          style={{
            backgroundColor: `rgba(59,130,246,${0.12 + (0.88 * value) / max})`,
            color: value / max > 0.5 ? 'white' : undefined,
          }}
        >
          <strong className="text-3xl tabular-nums">{value}</strong>
          <span className="mt-1 text-sm">
            {
              [
                ['TN', 'FP'],
                ['FN', 'TP'],
              ][rowIndex][j]
            }
          </span>
        </div>
      ))}
    </>
  );
}

function LoginExperiment({ data }: { data: ExperimentData }) {
  const defaults = data.rules.failed_login_burst;
  const [threshold, setThreshold] = useState(defaults.threshold);
  const [minutes, setMinutes] = useState(defaults.window_seconds / 60);
  const [applied, setApplied] = useState({
    threshold: defaults.threshold,
    minutes: defaults.window_seconds / 60,
  });
  const result = useMemo(
    () => simulateLoginRule(data.events, applied.threshold, applied.minutes * 60, defaults.cooldown_seconds),
    [data.events, applied, defaults.cooldown_seconds],
  );
  return (
    <article className="overflow-hidden rounded-2xl border border-blue-200 bg-white dark:border-blue-800/50 dark:bg-[var(--surface)]">
      <div className="border-b border-blue-100 bg-blue-50/60 p-5 dark:border-blue-900/50 dark:bg-blue-950/20 sm:px-6">
        <h2 className="text-lg font-semibold">Thử ngưỡng phát hiện đăng nhập sai</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-zinc-400">
          Chạy luật cửa sổ trượt trên toàn bộ mẫu, nhóm theo tài khoản/IP đã ẩn danh. Thay đổi này chỉ áp dụng
          cho phần thực nghiệm.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-6 p-5 sm:p-6 xl:grid-cols-[.9fr_1.1fr]">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            setApplied({ threshold, minutes });
          }}
          className="space-y-5"
        >
          <label className="block text-base font-medium">
            Số lần đăng nhập sai: <strong className="text-blue-600 dark:text-blue-400">{threshold}</strong>
            <input
              aria-label="Số lần đăng nhập sai"
              className="mt-4 block w-full accent-blue-600"
              type="range"
              min="3"
              max="10"
              step="1"
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
            />
          </label>
          <label className="block text-base font-medium">
            Cửa sổ thời gian
            <select
              aria-label="Cửa sổ thời gian"
              className="input mt-2 !text-base"
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            >
              {[1, 3, 5, 7, 10].map((minute) => (
                <option key={minute} value={minute}>
                  {minute} phút
                </option>
              ))}
            </select>
          </label>
          <p className="text-sm leading-6 text-slate-500 dark:text-zinc-400">
            Cooldown {defaults.cooldown_seconds / 60} phút · Một kịch bản tối đa một TP. Thử hạ ngưỡng để quan
            sát báo giả hoặc tăng ngưỡng để quan sát bỏ sót.
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="submit" className="btn-primary !min-h-11 !text-base">
              <Play className="h-4 w-4" /> Chạy thử luật
            </button>
            <button
              type="button"
              className="btn-secondary !min-h-11 !text-sm"
              onClick={() => {
                setThreshold(defaults.threshold);
                setMinutes(defaults.window_seconds / 60);
                setApplied({ threshold: defaults.threshold, minutes: defaults.window_seconds / 60 });
              }}
            >
              <RotateCcw className="h-4 w-4" /> Ngưỡng gốc
            </button>
          </div>
        </form>
        <div className="space-y-4" aria-live="polite" aria-atomic="true">
          <div className="text-base font-semibold">
            Kết quả với ≥{applied.threshold} lần / {applied.minutes} phút
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              ['TP', result.tp],
              ['FP', result.fp],
              ['FN', result.fn],
            ].map(([label, value]) => (
              <div key={String(label)} className="rounded-xl bg-slate-50 p-4 text-center dark:bg-zinc-900">
                <div className="text-sm text-slate-500 dark:text-zinc-400">{label}</div>
                <strong className="mt-2 block text-3xl tabular-nums">{value}</strong>
              </div>
            ))}
          </div>
          <p className="text-base leading-7">
            <strong>{result.candidates.length}</strong> kết quả phát hiện · Bao phủ{' '}
            <strong>
              {result.tp}/{result.scenarios}
            </strong>{' '}
            kịch bản đăng nhập sai.
          </p>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <span>
              Precision: <strong>{percent(result.precision)}</strong>
            </span>
            <span>
              Recall: <strong>{percent(result.recall)}</strong>
            </span>
            <span>
              F1: <strong>{percent(result.f1)}</strong>
            </span>
          </div>
          <details className="rounded-xl border border-slate-200 p-3 text-sm dark:border-zinc-700">
            <summary className="cursor-pointer font-medium">Xem các mốc phát hiện</summary>
            <ul className="mt-3 max-h-48 space-y-2 overflow-y-auto">
              {result.candidates.length ? (
                result.candidates.map((candidate, i) => (
                  <li
                    key={i}
                    className="flex flex-wrap justify-between gap-2 rounded-md bg-slate-50 p-2 dark:bg-zinc-900"
                  >
                    <span>
                      {formatLocal(candidate.at)} · {candidate.events} log
                    </span>
                    <span
                      className={
                        candidate.match
                          ? 'text-teal-700 dark:text-teal-300'
                          : 'text-amber-700 dark:text-amber-300'
                      }
                    >
                      {candidate.match ? 'Khớp kịch bản' : 'Báo giả'}
                    </span>
                  </li>
                ))
              ) : (
                <li>Chưa có kết quả đạt ngưỡng này.</li>
              )}
            </ul>
          </details>
        </div>
      </div>
    </article>
  );
}
