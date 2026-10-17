'use client';

import { ArrowLeft, ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, use, useState } from 'react';
import { AdminGate } from '@/components/auth/require-auth';
import { MetricTiles } from '@/components/evals/metrics';
import { Hit, Outcome } from '@/components/evals/outcome';
import { PageHeader } from '@/components/shell/app-shell';
import { Card } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { errorMessage } from '@/lib/api';
import { useCompare } from '@/lib/queries';
import type { EvalRun } from '@/lib/types';

const CONFIG_KEYS = [
  'topK',
  'hybrid',
  'threshold',
  'llmModel',
  'embeddingModel',
  'promptVersion',
  'judge',
] as const;

function RunHeader({ run, side, kbId }: { run: EvalRun; side: 'A' | 'B'; kbId: string }) {
  return (
    <Link
      href={`/kbs/${kbId}/evals/runs/${run.id}`}
      className="block rounded-lg border p-3 hover:bg-accent/40"
    >
      <p className="text-xs font-semibold text-muted-foreground">Run {side}</p>
      <p className="font-medium">{run.label}</p>
    </Link>
  );
}

function CompareInner({ kbId }: { kbId: string }) {
  const params = useSearchParams();
  const cmp = useCompare(params.get('a'), params.get('b'));
  const [changedOnly, setChangedOnly] = useState(true);
  if (cmp.isError) return <p className="text-sm text-destructive">{errorMessage(cmp.error)}</p>;
  if (!cmp.data) return <Skeleton className="h-96" />;
  const { a, b, items } = cmp.data;
  const shown = changedOnly ? items.filter((i) => i.changed) : items;
  return (
    <div className="space-y-6">
      <div className="grid items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
        <RunHeader run={a} side="A" kbId={kbId} />
        <ArrowRight className="mx-auto size-4 text-muted-foreground" aria-hidden />
        <RunHeader run={b} side="B" kbId={kbId} />
      </div>
      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <caption className="sr-only">Configuration differences</caption>
          <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2 font-medium">Setting</th>
              <th className="px-4 py-2 font-medium">A</th>
              <th className="px-4 py-2 font-medium">B</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {CONFIG_KEYS.map((k) => {
              const differs = String(a.config[k]) !== String(b.config[k]);
              return (
                <tr key={k} className={differs ? 'font-medium' : 'text-muted-foreground'}>
                  <td className="px-4 py-1.5">{k}</td>
                  <td className="px-4 py-1.5">{String(a.config[k])}</td>
                  <td className="px-4 py-1.5">
                    {String(b.config[k])}
                    {differs && (
                      <span className="ml-2 rounded bg-primary/12 px-1 text-xs text-primary">
                        changed
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      <div>
        <h2 className="mb-2 font-semibold">Run B, with change vs. run A</h2>
        <MetricTiles metrics={b.metrics} topK={b.config.topK} compareTo={a.metrics} />
      </div>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
          <h2 className="font-semibold">
            Per question{' '}
            <span className="font-normal text-muted-foreground">
              ({items.filter((i) => i.changed).length} changed of {items.length})
            </span>
          </h2>
          <div className="flex items-center gap-2">
            <Switch id="changed" checked={changedOnly} onCheckedChange={setChangedOnly} />
            <Label htmlFor="changed">Changed only</Label>
          </div>
        </div>
        {shown.length === 0 ? (
          <p className="p-6 text-center text-sm text-muted-foreground">
            No question changed outcome between the two runs.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-4 py-2 font-medium">Question</th>
                  <th className="px-4 py-2 font-medium">A</th>
                  <th className="px-4 py-2 font-medium">B</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {shown.map((row) => (
                  <tr key={row.item.id} className="align-top">
                    <td className="max-w-md px-4 py-2 font-medium">{row.item.question}</td>
                    {[row.a, row.b].map((r, i) => (
                      <td key={i} className="px-4 py-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <Outcome item={row.item} r={r} />
                          {row.item.answerable && <Hit hit={r.hit} />}
                        </div>
                        <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">
                          {r.answer}
                        </p>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}

export default function ComparePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return (
    <AdminGate>
      <div className="mx-auto max-w-6xl">
        <Link
          href={`/kbs/${id}/evals`}
          className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden /> Evaluations
        </Link>
        <PageHeader title="Compare runs" description="Same questions, two configurations." />
        <Suspense>
          <CompareInner kbId={id} />
        </Suspense>
      </div>
    </AdminGate>
  );
}
