'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Card } from '@/components/ui/card';
import { delta, ms, pct, usd } from '@/lib/format';
import type { EvalMetrics, EvalRun } from '@/lib/types';
import { cn, formatDateTime } from '@/lib/utils';

export const METRIC_SERIES = [
  { key: 'hitAtK', label: 'Hit@k', color: 'var(--series-1)' },
  { key: 'correctness', label: 'Correctness', color: 'var(--series-2)' },
  { key: 'faithfulness', label: 'Faithfulness', color: 'var(--series-3)' },
  { key: 'refusalAccuracy', label: 'Refusal accuracy', color: 'var(--series-4)' },
] as const;

const DESCRIPTIONS: Record<string, string> = {
  hitAtK: 'Expected source document among the retrieved top-k',
  correctness: 'Answer matches the expected answer',
  faithfulness: 'Answer sentences supported by the chunks they cite',
  refusalAccuracy: 'Out-of-scope questions answered with the fallback',
};

/** The four quality metrics plus latency, as stat tiles. */
export function MetricTiles({
  metrics,
  topK,
  compareTo,
}: {
  metrics: Partial<EvalMetrics>;
  topK?: number;
  compareTo?: Partial<EvalMetrics>;
}) {
  const tiles = [
    ...METRIC_SERIES.map((s) => ({
      key: s.key,
      label: s.key === 'hitAtK' && topK ? `Hit@${topK}` : s.label,
      value: pct(metrics[s.key] ?? null),
      d: compareTo ? delta(diff(metrics[s.key], compareTo[s.key]), 'pct') : null,
      good: (diff(metrics[s.key], compareTo?.[s.key]) ?? 0) >= 0,
      hint: DESCRIPTIONS[s.key],
    })),
    {
      key: 'latency',
      label: 'Latency p50 / p95',
      value: `${ms(metrics.latencyP50Ms)} / ${ms(metrics.latencyP95Ms)}`,
      d: compareTo
        ? delta(diff(metrics.latencyP95Ms, compareTo.latencyP95Ms), 'ms') + ' p95'
        : null,
      good: (diff(metrics.latencyP95Ms, compareTo?.latencyP95Ms) ?? 0) <= 0,
      hint: `False refusals ${pct(metrics.falseRefusalRate ?? null)} · cost ${usd(metrics.costUsd)}`,
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
      {tiles.map((t) => (
        <Card key={t.key} className="p-4" data-testid={`metric-${t.key}`}>
          <p className="text-xs font-medium text-muted-foreground">{t.label}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{t.value}</p>
          {t.d && (
            <p
              className={cn(
                'text-xs font-medium tabular-nums',
                t.d.startsWith('±')
                  ? 'text-muted-foreground'
                  : t.good
                    ? 'text-success'
                    : 'text-destructive',
              )}
            >
              {t.d} vs A
            </p>
          )}
          <p className="mt-1 text-xs text-muted-foreground">{t.hint}</p>
        </Card>
      ))}
    </div>
  );
}

function diff(a?: number | null, b?: number | null) {
  return typeof a === 'number' && typeof b === 'number' ? a - b : null;
}

type MetricKey = (typeof METRIC_SERIES)[number]['key'];
type HistoryRow = { name: string; label: string; at: string } & Record<MetricKey, number | null>;

/** Quality metrics across completed runs (oldest → newest). One 0–100% axis. */
export function RunHistoryChart({ runs }: { runs: EvalRun[] }) {
  const data = runs
    .filter((r) => r.status === 'COMPLETED')
    .slice()
    .reverse()
    .map((r, i) => ({
      name: `#${i + 1}`,
      label: r.label,
      at: r.finishedAt ?? r.createdAt,
      ...Object.fromEntries(
        METRIC_SERIES.map((s) => [
          s.key,
          r.metrics[s.key] === null || r.metrics[s.key] === undefined
            ? null
            : Math.round((r.metrics[s.key] as number) * 1000) / 10,
        ]),
      ),
    })) as HistoryRow[];
  if (data.length === 0)
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">No completed runs yet.</p>
    );
  const last = data[data.length - 1]!;
  return (
    <figure>
      <ul className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs" aria-label="Legend">
        {METRIC_SERIES.map((s) => (
          <li key={s.key} className="inline-flex items-center gap-1.5 text-muted-foreground">
            <span className="h-0.5 w-4 rounded-full" style={{ background: s.color }} aria-hidden />
            {s.label}{' '}
            <span className="font-medium tabular-nums text-foreground">{last[s.key] ?? '—'}%</span>
          </li>
        ))}
      </ul>
      <div
        className="h-64"
        role="img"
        aria-label={`Run history: ${data.length} completed runs. Latest: ${METRIC_SERIES.map((s) => `${s.label} ${last[s.key]}%`).join(', ')}.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: -12 }}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis
              dataKey="name"
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
            />
            <YAxis
              domain={[0, 100]}
              ticks={[0, 25, 50, 75, 100]}
              unit="%"
              tickLine={false}
              axisLine={false}
              tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
            />
            <Tooltip
              cursor={{ stroke: 'var(--muted-foreground)', strokeDasharray: '3 3' }}
              contentStyle={{
                background: 'var(--popover)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                fontSize: 12,
                color: 'var(--popover-foreground)',
              }}
              labelFormatter={(_, p) => {
                const row = p?.[0]?.payload as { label: string; at: string } | undefined;
                return row ? `${row.label} · ${formatDateTime(row.at)}` : '';
              }}
              formatter={(v: number, key: string) => [
                `${v}%`,
                METRIC_SERIES.find((s) => s.key === key)?.label ?? key,
              ]}
            />
            {METRIC_SERIES.map((s) => (
              <Line
                key={s.key}
                type="monotone"
                dataKey={s.key}
                stroke={s.color}
                strokeWidth={2}
                dot={{ r: 4, strokeWidth: 2, stroke: 'var(--card)', fill: s.color }}
                activeDot={{ r: 5 }}
                connectNulls
                isAnimationActive={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
      <figcaption className="sr-only">Exact values are listed in the runs table below.</figcaption>
    </figure>
  );
}
