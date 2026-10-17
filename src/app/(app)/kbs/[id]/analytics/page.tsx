'use client';

import { BarChart3, Info, Table2, ThumbsDown } from 'lucide-react';
import { use, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { AdminGate } from '@/components/auth/require-auth';
import { PageHeader } from '@/components/shell/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { NativeSelect } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ms, pct } from '@/lib/format';
import { useAnalytics } from '@/lib/queries';
import type { Analytics } from '@/lib/types';
import { formatDateTime, formatDay } from '@/lib/utils';

const SERIES = [
  { key: 'answered', label: 'Answered', color: 'var(--series-1)' },
  { key: 'refused', label: 'Fallback', color: 'var(--series-2)' },
] as const;

function Kpis({ t }: { t: Analytics['totals'] }) {
  const tiles = [
    {
      label: 'Questions',
      value: t.questions.toLocaleString(),
      hint: `${t.conversations} conversations · ${pct(t.widgetShare, 0)} via widget`,
    },
    {
      label: 'Answer rate',
      value: pct(t.answerRate, 0),
      hint: `${t.refused} fallbacks · ${t.lowConfidence} low-confidence answers`,
    },
    {
      label: 'Helpful',
      value: pct(t.feedbackRatio, 0),
      hint: `${t.feedbackUp} up · ${t.feedbackDown} down`,
    },
    {
      label: 'Latency p50 / p95',
      value: `${ms(t.latencyP50Ms)} / ${ms(t.latencyP95Ms)}`,
      hint: 'Question → full answer',
    },
  ];
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map((x) => (
        <Card key={x.label} className="p-4">
          <p className="text-xs font-medium text-muted-foreground">{x.label}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums tracking-tight">{x.value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{x.hint}</p>
        </Card>
      ))}
    </div>
  );
}

function PerDay({ rows }: { rows: Analytics['questionsPerDay'] }) {
  const [table, setTable] = useState(false);
  const data = rows.map((r) => ({
    ...r,
    answered: r.questions - r.refused,
    day: formatDay(r.date),
  }));
  const total = data.reduce((n, r) => n + r.questions, 0);
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle>Questions per day</CardTitle>
          <CardDescription>
            Answered with citations vs. fallback (“not in the docs”).
          </CardDescription>
        </div>
        <Button size="sm" variant="ghost" onClick={() => setTable((v) => !v)} aria-pressed={table}>
          {table ? <BarChart3 /> : <Table2 />} {table ? 'Chart' : 'Table'}
        </Button>
      </CardHeader>
      <CardContent>
        {table ? (
          <div className="max-h-72 overflow-y-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Day</th>
                  <th className="px-3 py-2 text-right font-medium">Questions</th>
                  <th className="px-3 py-2 text-right font-medium">Answered</th>
                  <th className="px-3 py-2 text-right font-medium">Fallback</th>
                </tr>
              </thead>
              <tbody className="divide-y tabular-nums">
                {data
                  .slice()
                  .reverse()
                  .map((r) => (
                    <tr key={r.date}>
                      <td className="px-3 py-1.5">{r.day}</td>
                      <td className="px-3 py-1.5 text-right">{r.questions}</td>
                      <td className="px-3 py-1.5 text-right">{r.answered}</td>
                      <td className="px-3 py-1.5 text-right">{r.refused}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        ) : (
          <>
            <ul className="mb-2 flex gap-4 text-xs text-muted-foreground" aria-label="Legend">
              {SERIES.map((s) => (
                <li key={s.key} className="inline-flex items-center gap-1.5">
                  <span
                    className="size-2.5 rounded-sm"
                    style={{ background: s.color }}
                    aria-hidden
                  />{' '}
                  {s.label}
                </li>
              ))}
            </ul>
            <div
              className="h-64"
              role="img"
              aria-label={`${total} questions over ${data.length} days. Use the table view for exact values.`}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data}
                  margin={{ top: 4, right: 4, bottom: 0, left: -20 }}
                  barCategoryGap={2}
                >
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis
                    dataKey="day"
                    tickLine={false}
                    axisLine={false}
                    minTickGap={24}
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickLine={false}
                    axisLine={false}
                    tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--accent)', opacity: 0.5 }}
                    contentStyle={{
                      background: 'var(--popover)',
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                      fontSize: 12,
                      color: 'var(--popover-foreground)',
                    }}
                    formatter={(v: number, key: string) => [
                      v,
                      SERIES.find((s) => s.key === key)?.label ?? key,
                    ]}
                  />
                  <Bar
                    dataKey="answered"
                    stackId="q"
                    fill={SERIES[0].color}
                    stroke="var(--card)"
                    strokeWidth={1}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="refused"
                    stackId="q"
                    fill={SERIES[1].color}
                    stroke="var(--card)"
                    strokeWidth={1}
                    radius={[4, 4, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function TopDocuments({ docs }: { docs: Analytics['topDocuments'] }) {
  const max = Math.max(1, ...docs.map((d) => d.citations));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Most cited documents</CardTitle>
        <CardDescription>Citations in answers over the period.</CardDescription>
      </CardHeader>
      <CardContent>
        {!docs.length ? (
          <p className="text-sm text-muted-foreground">No citations yet.</p>
        ) : (
          <ul className="space-y-2.5">
            {docs.map((d) => (
              <li key={d.documentId}>
                <div className="mb-1 flex justify-between gap-2 text-sm">
                  <span className="truncate">{d.title}</span>
                  <span className="font-medium tabular-nums">{d.citations}</span>
                </div>
                <div className="h-2 rounded-full bg-muted" aria-hidden>
                  <div
                    className="h-2 rounded-full"
                    style={{
                      width: `${(d.citations / max) * 100}%`,
                      background: 'var(--series-1)',
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function ContentGaps({ gaps }: { gaps: Analytics['contentGaps'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Content gaps</CardTitle>
        <CardDescription>
          Questions that got the fallback or a low-confidence answer — candidates for new
          documentation.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!gaps.length ? (
          <p className="text-sm text-muted-foreground">No unanswered questions in this period.</p>
        ) : (
          <ul className="divide-y">
            {gaps.map((g) => (
              <li
                key={g.question}
                className="flex items-start justify-between gap-3 py-2"
                data-testid="content-gap"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium">{g.question}</p>
                  <p className="text-xs text-muted-foreground">
                    Last asked {formatDateTime(g.lastAsked)}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge variant={g.refused ? 'destructive' : 'warning'}>
                    {g.refused ? 'Fallback' : 'Low confidence'}
                  </Badge>
                  <span className="w-8 text-right text-sm tabular-nums" title="Times asked">
                    ×{g.count}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function NegativeFeedback({ items }: { items: Analytics['recentNegativeFeedback'] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent negative feedback</CardTitle>
      </CardHeader>
      <CardContent>
        {!items.length ? (
          <p className="text-sm text-muted-foreground">No thumbs-down in this period.</p>
        ) : (
          <ul className="space-y-3">
            {items.map((f) => (
              <li key={f.messageId} className="flex gap-2 text-sm">
                <ThumbsDown className="mt-0.5 size-3.5 shrink-0 text-destructive" aria-hidden />
                <div className="min-w-0">
                  <p className="font-medium">{f.question ?? '—'}</p>
                  {f.comment && <p className="text-muted-foreground">“{f.comment}”</p>}
                  <p className="text-xs text-muted-foreground">{formatDateTime(f.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export default function AnalyticsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [days, setDays] = useState(30);
  const a = useAnalytics(id, days);
  return (
    <AdminGate>
      <div className="mx-auto max-w-6xl space-y-6">
        <PageHeader
          title="Analytics"
          description="What people ask, what the docs can't answer yet, and how the answers land."
          actions={
            <NativeSelect
              aria-label="Period"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="w-40"
            >
              <option value={7}>Last 7 days</option>
              <option value={30}>Last 30 days</option>
              <option value={90}>Last 90 days</option>
            </NativeSelect>
          }
        />
        {a.isPending ? (
          <Skeleton className="h-96" />
        ) : !a.data || a.data.totals.questions === 0 ? (
          <EmptyState
            icon={Info}
            title="No questions yet"
            description="Analytics appear once people start asking questions in the app or the widget."
          />
        ) : (
          <>
            <Kpis t={a.data.totals} />
            <PerDay rows={a.data.questionsPerDay} />
            <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
              <ContentGaps gaps={a.data.contentGaps} />
              <div className="space-y-6">
                <TopDocuments docs={a.data.topDocuments} />
                <NegativeFeedback items={a.data.recentNegativeFeedback} />
              </div>
            </div>
          </>
        )}
      </div>
    </AdminGate>
  );
}
