'use client';

import { ArrowLeft, ChevronDown, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { use, useState } from 'react';
import { AdminGate } from '@/components/auth/require-auth';
import { Answer } from '@/components/chat/message';
import { SourceViewer } from '@/components/chat/source-viewer';
import { MetricTiles } from '@/components/evals/metrics';
import { Hit, Outcome } from '@/components/evals/outcome';
import { PageHeader } from '@/components/shell/app-shell';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { NativeSelect } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ms, pct } from '@/lib/format';
import { useEvalRun } from '@/lib/queries';
import type { Citation, EvalResult } from '@/lib/types';
import { cn, formatDateTime } from '@/lib/utils';

type Filter = 'all' | 'misses' | 'refused' | 'outOfScope';

function isMiss(r: EvalResult) {
  return r.item.answerable
    ? r.refused || r.hit === false || (r.correctness ?? 0) < 0.5
    : !r.refusedCorrectly;
}

function ResultRow({ r, n, onOpen }: { r: EvalResult; n: number; onOpen: (c: Citation) => void }) {
  const [open, setOpen] = useState(false);
  const expectedDoc = r.item.expectedDocumentId;
  return (
    <li className="border-b last:border-b-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-accent/40"
      >
        <span className="w-6 shrink-0 pt-0.5 text-xs tabular-nums text-muted-foreground">{n}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">{r.item.question}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <Outcome item={r.item} r={r} />
            {r.item.answerable && <Hit hit={r.hit} />}
            {r.faithfulness !== null && <span>faithful {pct(r.faithfulness, 0)}</span>}
            <span>{ms(r.latencyMs)}</span>
          </span>
        </span>
        <ChevronDown
          className={cn(
            'mt-1 size-4 shrink-0 text-muted-foreground transition-transform',
            open && 'rotate-180',
          )}
          aria-hidden
        />
      </button>
      {open && (
        <div className="grid gap-4 bg-muted/20 px-4 pb-4 pl-13 lg:grid-cols-2">
          <div className="space-y-3">
            {r.item.answerable && (
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Expected
                </p>
                <p className="text-sm">{r.item.expectedAnswer || '—'}</p>
                <p className="text-xs text-muted-foreground">
                  Source: {r.item.expectedDocumentTitle ?? '—'}
                </p>
              </div>
            )}
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                Answer
              </p>
              {r.refused ? (
                <p className="text-sm italic text-muted-foreground">{r.answer}</p>
              ) : (
                <Answer content={r.answer} citations={r.citations} onOpen={onOpen} />
              )}
              {r.debug.refusalReason && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Refusal reason: {r.debug.refusalReason.replaceAll('_', ' ')}
                </p>
              )}
            </div>
          </div>
          <div>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Retrieved chunks (best similarity {r.debug.bestSimilarity?.toFixed(3) ?? '—'})
            </p>
            <ol className="space-y-1 text-xs">
              {(r.debug.chunks ?? []).map((c, i) => (
                <li
                  key={c.chunk_id}
                  className={cn(
                    'rounded border px-2 py-1',
                    c.document_id === expectedDoc && 'border-success/50 bg-success/10',
                  )}
                >
                  <span className="font-medium">
                    {i + 1}. {c.document_title}
                  </span>
                  <span className="text-muted-foreground"> · {c.heading_path}</span>
                  <span className="float-right tabular-nums text-muted-foreground">
                    cos {c.similarity.toFixed(3)} · v{c.vector_rank ?? '–'} · f{c.fts_rank ?? '–'}
                  </span>
                  {c.document_id === expectedDoc && (
                    <span className="ml-1 text-success">expected source</span>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </li>
  );
}

export default function RunPage({ params }: { params: Promise<{ id: string; runId: string }> }) {
  const { id, runId } = use(params);
  const run = useEvalRun(runId);
  const [filter, setFilter] = useState<Filter>('all');
  const [source, setSource] = useState<Citation | null>(null);
  const data = run.data;
  const results = (data?.results ?? []).filter((r) =>
    filter === 'all'
      ? true
      : filter === 'misses'
        ? isMiss(r)
        : filter === 'refused'
          ? r.refused
          : !r.item.answerable,
  );
  return (
    <AdminGate>
      <div className="mx-auto max-w-6xl space-y-6">
        <Link
          href={`/kbs/${id}/evals`}
          className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="size-4" aria-hidden /> Evaluations
        </Link>
        {!data ? (
          <Skeleton className="h-96" />
        ) : (
          <>
            <PageHeader
              title={data.label || 'Eval run'}
              description={
                <>
                  Set “{data.setName}” · {formatDateTime(data.createdAt)} ·{' '}
                  {data.config.llmProvider}/{data.config.llmModel} · {data.config.embeddingModel} ·
                  top-{data.config.topK} · {data.config.hybrid ? 'hybrid' : 'vector only'} ·
                  threshold {data.config.threshold} · judge: {data.config.judge}
                </>
              }
            />
            {data.status !== 'COMPLETED' ? (
              <Card className="flex items-center gap-2 p-6 text-sm">
                {data.status === 'FAILED' ? (
                  <span className="text-destructive">Run failed: {data.error}</span>
                ) : (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden /> Running… results appear
                    when every question has been answered.
                  </>
                )}
              </Card>
            ) : (
              <>
                <MetricTiles metrics={data.metrics} topK={data.config.topK} />
                <Card>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
                    <h2 className="font-semibold">
                      Questions{' '}
                      <span className="font-normal text-muted-foreground">({results.length})</span>
                    </h2>
                    <NativeSelect
                      aria-label="Filter results"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value as Filter)}
                      className="w-48"
                    >
                      <option value="all">All questions</option>
                      <option value="misses">Misses only</option>
                      <option value="refused">Refused</option>
                      <option value="outOfScope">Out-of-scope</option>
                    </NativeSelect>
                  </div>
                  <ul>
                    {results.map((r) => (
                      <ResultRow
                        key={r.id}
                        r={r}
                        n={(data.results.indexOf(r) ?? 0) + 1}
                        onOpen={setSource}
                      />
                    ))}
                  </ul>
                </Card>
              </>
            )}
          </>
        )}
      </div>
      <Dialog open={!!source} onOpenChange={(o) => !o && setSource(null)}>
        <DialogContent
          title="Source"
          className="flex h-[80dvh] max-w-2xl flex-col p-0 [&>div:first-child]:sr-only"
        >
          {source && <SourceViewer citation={source} onClose={() => setSource(null)} />}
        </DialogContent>
      </Dialog>
    </AdminGate>
  );
}
