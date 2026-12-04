import snapshot from '../../../public/analytics/experiment.json';
import {
  simulateLoginRule,
  summarizeEvents,
  type ExperimentData,
  type ExperimentEvent,
} from './experiment-model';

const data = snapshot as unknown as ExperimentData;

describe('Synthetic experiment analysis', () => {
  it('browser login simulation agrees with the evaluated Python baseline on all 1,000 events', () => {
    const cfg = data.rules.failed_login_burst;
    const result = simulateLoginRule(data.events, cfg.threshold, cfg.window_seconds, cfg.cooldown_seconds);
    const baseline = data.baseline.perRule.failed_login_burst;
    expect(result).toMatchObject({
      tp: baseline.tp,
      fp: baseline.fp,
      fn: baseline.fn,
      precision: baseline.precision,
      recall: baseline.recall,
      f1: baseline.f1,
    });
    expect(result.candidates).toHaveLength(baseline.candidates);
    expect(result.tp).toBe(4);
  });

  it('changing the threshold exposes false positives and missed scenarios on the labeled dataset', () => {
    const cfg = data.rules.failed_login_burst;
    const lower = simulateLoginRule(data.events, 3, cfg.window_seconds, cfg.cooldown_seconds);
    const higher = simulateLoginRule(data.events, 8, cfg.window_seconds, cfg.cooldown_seconds);
    expect(lower.fp).toBeGreaterThan(0);
    expect(lower.recall).toBe(1);
    expect(higher.fn).toBeGreaterThan(0);
    expect(higher.recall).toBeLessThan(1);
  });

  it('includes an event exactly at the window boundary, but excludes an older one', () => {
    const event = (id: string, at: string): ExperimentEvent => ({
      id,
      at,
      type: 'AUTH_LOGIN_FAILED',
      severity: 'LOW',
      label: 'anomaly',
      scenario: 'one',
      scenarioType: 'brute_force_login',
      group: 'same',
    });
    const first = event('a', '2026-11-15T00:00:00.000Z');
    expect(simulateLoginRule([first, event('b', '2026-11-15T00:05:00.000Z')], 2, 300, 900).tp).toBe(1);
    expect(simulateLoginRule([first, event('b', '2026-11-15T00:05:00.001Z')], 2, 300, 900).tp).toBe(0);
  });

  it('never combines login events from different groups to reach the threshold', () => {
    const rows: ExperimentEvent[] = Array.from({ length: 5 }, (_, i) => ({
      id: String(i),
      at: `2026-11-15T00:00:0${i}Z`,
      type: 'AUTH_LOGIN_FAILED',
      severity: 'LOW',
      label: 'normal',
      scenario: 'normal',
      scenarioType: 'normal_traffic',
      group: i < 3 ? 'first' : 'second',
    }));
    expect(simulateLoginRule(rows, 5, 300, 900).candidates).toHaveLength(0);
  });

  it('all chart totals follow intersecting filters and keep empty days on the axis', () => {
    const filter = { from: '2026-11-15', to: '2026-11-21', severity: '', eventType: '' };
    const all = summarizeEvents(data.events, filter);
    expect(all.count).toBe(1000);
    expect(all.anomalies).toBe(60);
    expect(all.daily.find((day) => day.day === '2026-11-19')?.count).toBe(209);
    const login = summarizeEvents(data.events, { ...filter, eventType: 'AUTH_LOGIN_FAILED' });
    expect(login.count).toBe(51);
    expect(login.daily).toHaveLength(7);
    expect(login.types).toEqual([{ name: 'AUTH_LOGIN_FAILED', count: 51 }]);
    expect(login.severity.reduce((sum, row) => sum + row.count, 0)).toBe(51);
    expect(login.daily.flatMap((row) => row.hours).reduce((sum, count) => sum + count, 0)).toBe(51);
    expect(
      summarizeEvents(data.events, { ...filter, eventType: 'AUTH_LOGIN_FAILED', severity: 'HIGH' }).count,
    ).toBe(0);
  });
});
