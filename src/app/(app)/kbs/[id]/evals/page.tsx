'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FileUp,
  FlaskConical,
  GitCompare,
  Loader2,
  Pencil,
  Play,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { use, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { AdminGate } from '@/components/auth/require-auth';
import { RunHistoryChart } from '@/components/evals/metrics';
import { PageHeader } from '@/components/shell/app-shell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, NativeSelect, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { api, errorMessage } from '@/lib/api';
import { ms, pct } from '@/lib/format';
import { qk, useDocuments, useEvalRuns, useEvalSet, useEvalSets, useKb } from '@/lib/queries';
import type { EvalItem, EvalRun } from '@/lib/types';
import { formatDateTime } from '@/lib/utils';

function StatusBadge({ run }: { run: EvalRun }) {
  if (run.status === 'COMPLETED') return <Badge variant="success">Completed</Badge>;
  if (run.status === 'FAILED')
    return (
      <Badge variant="destructive" title={run.error ?? ''}>
        Failed
      </Badge>
    );
  return (
    <Badge>
      <Loader2 className="size-3 animate-spin" aria-hidden />{' '}
      {run.status === 'QUEUED' ? 'Queued' : 'Running'}
    </Badge>
  );
}

function NewRun({ setId, kbId, disabled }: { setId: string; kbId: string; disabled: boolean }) {
  const kb = useKb(kbId);
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState('');
  const [topK, setTopK] = useState(6);
  const [hybrid, setHybrid] = useState(true);
  const [threshold, setThreshold] = useState(0.12);
  useEffect(() => {
    if (kb.data && open) {
      setTopK(kb.data.settings.topK);
      setHybrid(kb.data.settings.hybrid);
      setThreshold(kb.data.settings.threshold);
    }
  }, [kb.data, open]);
  const start = useMutation({
    mutationFn: () =>
      api<EvalRun>(`/eval-sets/${setId}/runs`, { body: { label, topK, hybrid, threshold } }),
    onSuccess: () => {
      setOpen(false);
      setLabel('');
      toast.success('Eval run started');
      void qc.invalidateQueries({ queryKey: qk.evalRuns(setId) });
      void qc.invalidateQueries({ queryKey: qk.evalSets(kbId) });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={disabled}>
        <Play /> Run evaluation
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title="Run evaluation"
          description="Every question goes through the real pipeline. Change settings here to compare configurations without touching the live assistant."
        >
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              start.mutate();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="run-label">Label (optional)</Label>
              <Input
                id="run-label"
                maxLength={120}
                placeholder={`top-k ${topK} · ${hybrid ? 'hybrid' : 'vector only'}`}
                value={label}
                onChange={(e) => setLabel(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="run-topk">Top-k</Label>
                <Input
                  id="run-topk"
                  type="number"
                  min={1}
                  max={20}
                  value={topK}
                  onChange={(e) => setTopK(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="run-threshold">Threshold</Label>
                <Input
                  id="run-threshold"
                  type="number"
                  min={0}
                  max={1}
                  step={0.01}
                  value={threshold}
                  onChange={(e) => setThreshold(Number(e.target.value))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="run-hybrid">Hybrid</Label>
                <div className="flex h-9 items-center">
                  <Switch id="run-hybrid" checked={hybrid} onCheckedChange={setHybrid} />
                </div>
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" loading={start.isPending}>
                Start run
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

function RunsCard({ kbId, setId }: { kbId: string; setId: string }) {
  const runs = useEvalRuns(setId);
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const busy = runs.data?.some((r) => r.status === 'QUEUED' || r.status === 'RUNNING') ?? false;
  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p.slice(-1), id]));
  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle>Runs</CardTitle>
          <CardDescription>
            Quality over time. Pick two runs to compare them side by side.
          </CardDescription>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            disabled={picked.length !== 2}
            onClick={() => {
              const [a, b] = [...picked].sort(
                (x, y) =>
                  (runs.data?.findIndex((r) => r.id === y) ?? 0) -
                  (runs.data?.findIndex((r) => r.id === x) ?? 0),
              );
              router.push(`/kbs/${kbId}/evals/compare?a=${a}&b=${b}`);
            }}
          >
            <GitCompare /> Compare{picked.length ? ` (${picked.length}/2)` : ''}
          </Button>
          <NewRun setId={setId} kbId={kbId} disabled={busy} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {runs.isPending ? (
          <Skeleton className="h-64" />
        ) : (
          <RunHistoryChart runs={runs.data ?? []} />
        )}
        {!!runs.data?.length && (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="w-10 px-3 py-2">
                    <span className="sr-only">Compare</span>
                  </th>
                  <th className="px-3 py-2 font-medium">Run</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 text-right font-medium">Hit@k</th>
                  <th className="px-3 py-2 text-right font-medium">Correct</th>
                  <th className="px-3 py-2 text-right font-medium">Faithful</th>
                  <th className="px-3 py-2 text-right font-medium">Refusal acc.</th>
                  <th className="px-3 py-2 text-right font-medium">p95</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {runs.data.map((r) => (
                  <tr key={r.id} data-testid="run-row">
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        className="size-4 accent-[var(--primary)]"
                        aria-label={`Select ${r.label} for comparison`}
                        checked={picked.includes(r.id)}
                        disabled={r.status !== 'COMPLETED'}
                        onChange={() => toggle(r.id)}
                      />
                    </td>
                    <td className="px-3 py-2">
                      <Link
                        href={`/kbs/${kbId}/evals/runs/${r.id}`}
                        className="font-medium hover:underline"
                      >
                        {r.label || 'Run'}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {formatDateTime(r.createdAt)} · {r.config.llmModel} · top-{r.config.topK}{' '}
                        {r.config.hybrid ? 'hybrid' : 'vector'}
                      </p>
                    </td>
                    <td className="px-3 py-2">
                      <StatusBadge run={r} />
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">{pct(r.metrics.hitAtK)}</td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {pct(r.metrics.correctness)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {pct(r.metrics.faithfulness)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {pct(r.metrics.refusalAccuracy)}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {ms(r.metrics.latencyP95Ms)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function ItemDialog({
  setId,
  kbId,
  item,
  open,
  onOpenChange,
}: {
  setId: string;
  kbId: string;
  item: EvalItem | null;
  open: boolean;
  onOpenChange: (o: boolean) => void;
}) {
  const docs = useDocuments(kbId);
  const qc = useQueryClient();
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [doc, setDoc] = useState('');
  const [answerable, setAnswerable] = useState(true);
  useEffect(() => {
    if (open) {
      setQuestion(item?.question ?? '');
      setAnswer(item?.expectedAnswer ?? '');
      setDoc(item?.expectedDocumentId ?? '');
      setAnswerable(item?.answerable ?? true);
    }
  }, [open, item]);
  const save = useMutation({
    mutationFn: () => {
      const body = {
        question,
        expectedAnswer: answer,
        answerable,
        expectedDocumentId: doc || null,
        clearExpectedDocument: !doc,
      };
      return item
        ? api(`/eval-items/${item.id}`, { method: 'PATCH', body })
        : api(`/eval-sets/${setId}/items`, { body });
    },
    onSuccess: () => {
      onOpenChange(false);
      void qc.invalidateQueries({ queryKey: qk.evalSet(setId) });
      void qc.invalidateQueries({ queryKey: qk.evalSets(kbId) });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={item ? 'Edit question' : 'Add question'}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="q">Question</Label>
            <Textarea
              id="q"
              required
              minLength={3}
              maxLength={1000}
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2">
            <Switch id="answerable" checked={answerable} onCheckedChange={setAnswerable} />
            <Label htmlFor="answerable">Answerable from the documents</Label>
          </div>
          {answerable && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="a">Expected answer</Label>
                <Textarea
                  id="a"
                  maxLength={4000}
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="doc">Expected source document</Label>
                <NativeSelect id="doc" value={doc} onChange={(e) => setDoc(e.target.value)}>
                  <option value="">— none (excluded from hit@k) —</option>
                  {(docs.data ?? []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.title}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            </>
          )}
          <div className="flex justify-end">
            <Button type="submit" loading={save.isPending}>
              Save
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function QuestionsCard({ kbId, setId }: { kbId: string; setId: string }) {
  const set = useEvalSet(setId);
  const qc = useQueryClient();
  const file = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<EvalItem | null>(null);
  const [dialog, setDialog] = useState(false);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: qk.evalSet(setId) });
    void qc.invalidateQueries({ queryKey: qk.evalSets(kbId) });
  };
  const importCsv = useMutation({
    mutationFn: (f: File) => {
      const form = new FormData();
      form.append('file', f);
      return api<{ imported: number; errors: { line: number; message: string }[] }>(
        `/eval-sets/${setId}/import`,
        { form },
      );
    },
    onSuccess: (r) => {
      toast.success(`Imported ${r.imported} question${r.imported === 1 ? '' : 's'}`);
      r.errors.slice(0, 5).forEach((e) => toast.error(`Line ${e.line}: ${e.message}`));
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const generate = useMutation({
    mutationFn: () =>
      api<{ added: number }>(`/eval-sets/${setId}/generate`, { body: { count: 30 } }),
    onSuccess: (r) => {
      toast.success(`Added ${r.added} candidate questions — review and edit them below`);
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const items = set.data?.items ?? [];
  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div>
          <CardTitle>Questions</CardTitle>
          <CardDescription>
            {items.filter((i) => i.answerable).length} answerable ·{' '}
            {items.filter((i) => !i.answerable).length} out-of-scope. CSV columns: question,
            expected_answer, expected_source, answerable.
          </CardDescription>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => generate.mutate()} loading={generate.isPending}>
            <Sparkles /> Generate 30
          </Button>
          <Button
            variant="outline"
            onClick={() => file.current?.click()}
            loading={importCsv.isPending}
          >
            <FileUp /> Import CSV
          </Button>
          <input
            ref={file}
            type="file"
            accept=".csv,text/csv"
            className="sr-only"
            aria-label="Import CSV"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) importCsv.mutate(f);
              e.target.value = '';
            }}
          />
          <Button
            onClick={() => {
              setEditing(null);
              setDialog(true);
            }}
          >
            <Plus /> Add
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {set.isPending ? (
          <Skeleton className="h-48" />
        ) : !items.length ? (
          <p className="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
            No questions yet. Generate candidates from your documents, import a CSV, or add them one
            by one.
          </p>
        ) : (
          <div className="max-h-[480px] overflow-y-auto rounded-lg border">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-muted text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">#</th>
                  <th className="px-3 py-2 font-medium">Question</th>
                  <th className="hidden px-3 py-2 font-medium md:table-cell">Expected source</th>
                  <th className="px-3 py-2">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {items.map((it, i) => (
                  <tr key={it.id} className="align-top">
                    <td className="px-3 py-2 tabular-nums text-muted-foreground">{i + 1}</td>
                    <td className="px-3 py-2">
                      <p className="font-medium">{it.question}</p>
                      {it.answerable ? (
                        <p className="line-clamp-2 text-xs text-muted-foreground">
                          {it.expectedAnswer || 'No expected answer'}
                        </p>
                      ) : (
                        <Badge variant="secondary" className="mt-0.5">
                          Out of scope — should refuse
                        </Badge>
                      )}
                    </td>
                    <td className="hidden px-3 py-2 text-muted-foreground md:table-cell">
                      {it.expectedDocumentTitle ?? '—'}
                    </td>
                    <td className="px-3 py-2">
                      <div className="flex justify-end gap-1">
                        <Button
                          size="icon"
                          variant="ghost"
                          aria-label={`Edit question ${i + 1}`}
                          onClick={() => {
                            setEditing(it);
                            setDialog(true);
                          }}
                        >
                          <Pencil />
                        </Button>
                        <ConfirmDialog
                          title="Delete this question?"
                          description="Past runs keep their results for it; future runs skip it."
                          confirmLabel="Delete"
                          onConfirm={async () => {
                            await api(`/eval-items/${it.id}`, { method: 'DELETE' });
                            refresh();
                          }}
                          trigger={
                            <Button
                              size="icon"
                              variant="ghost"
                              aria-label={`Delete question ${i + 1}`}
                            >
                              <Trash2 />
                            </Button>
                          }
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
      <ItemDialog setId={setId} kbId={kbId} item={editing} open={dialog} onOpenChange={setDialog} />
    </Card>
  );
}

function NewSet({ kbId, onCreated }: { kbId: string; onCreated: (id: string) => void }) {
  const [name, setName] = useState('');
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const create = useMutation({
    mutationFn: () => api<{ id: string }>(`/kbs/${kbId}/eval-sets`, { body: { name } }),
    onSuccess: (s) => {
      setOpen(false);
      setName('');
      void qc.invalidateQueries({ queryKey: qk.evalSets(kbId) });
      onCreated(s.id);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Plus /> New set
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="New eval set">
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="set-name">Name</Label>
              <Input
                id="set-name"
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Billing regression set"
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" loading={create.isPending}>
                Create
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function EvalsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const sets = useEvalSets(id);
  const [setId, setSetId] = useState<string | null>(null);
  useEffect(() => {
    if (!setId && sets.data?.length) setSetId(sets.data[0]!.id);
  }, [sets.data, setId]);
  return (
    <AdminGate>
      <div className="mx-auto max-w-6xl space-y-6">
        <PageHeader
          title="Evaluations"
          description="Measure retrieval and answer quality on a fixed question set, and compare configurations."
          actions={
            <>
              {!!sets.data?.length && (
                <NativeSelect
                  aria-label="Eval set"
                  value={setId ?? ''}
                  onChange={(e) => setSetId(e.target.value)}
                  className="w-56"
                >
                  {sets.data.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.itemCount})
                    </option>
                  ))}
                </NativeSelect>
              )}
              <NewSet kbId={id} onCreated={setSetId} />
            </>
          }
        />
        {sets.isPending ? (
          <Skeleton className="h-96" />
        ) : !sets.data?.length || !setId ? (
          <EmptyState
            icon={FlaskConical}
            title="No eval sets yet"
            description="Create a set of questions with expected answers and sources, including a few the documents can't answer."
          />
        ) : (
          <>
            <RunsCard key={`runs-${setId}`} kbId={id} setId={setId} />
            <QuestionsCard key={`items-${setId}`} kbId={id} setId={setId} />
          </>
        )}
      </div>
    </AdminGate>
  );
}
