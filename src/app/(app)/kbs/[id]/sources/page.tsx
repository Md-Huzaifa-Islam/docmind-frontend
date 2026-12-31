'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderSync,
  Globe,
  Link2,
  Loader2,
  RotateCcw,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { use, useRef, useState } from 'react';
import { toast } from 'sonner';
import { AdminGate } from '@/components/auth/require-auth';
import { PageHeader } from '@/components/shell/app-shell';
import { DriveCard, useDriveFlagToast } from '@/components/sources/drive-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import { Input, NativeSelect } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip } from '@/components/ui/tooltip';
import { api, errorMessage } from '@/lib/api';
import { PIPELINE, bytes, isProcessing, pipelineProgress } from '@/lib/format';
import { qk, useDocuments, useKb } from '@/lib/queries';
import type { DocumentRow, UploadResult } from '@/lib/types';
import { cn, formatDateTime } from '@/lib/utils';

const ACCEPT = '.pdf,.docx,.md,.markdown,.txt';
const MAX_MB = 20;

function summarize(results: UploadResult[]) {
  const by = (o: UploadResult['outcome']) => results.filter((r) => r.outcome === o).length;
  const parts = [
    by('created') && `${by('created')} added`,
    by('replaced') && `${by('replaced')} replaced`,
    by('skipped') && `${by('skipped')} unchanged (skipped)`,
  ].filter(Boolean);
  if (parts.length) toast.success(parts.join(' · '));
  results
    .filter((r) => r.outcome === 'rejected')
    .forEach((r) => toast.error(`${r.filename}: ${r.reason}`));
}

function Uploader({ kbId }: { kbId: string }) {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const upload = useMutation({
    mutationFn: (files: File[]) => {
      const form = new FormData();
      files.forEach((f) => form.append('files', f));
      return api<UploadResult[]>(`/kbs/${kbId}/documents`, { form });
    },
    onSuccess: (r) => {
      summarize(r);
      void qc.invalidateQueries({ queryKey: qk.documents(kbId) });
      void qc.invalidateQueries({ queryKey: qk.kbs });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const send = (list: FileList | null) => {
    const files = Array.from(list ?? []);
    const big = files.filter((f) => f.size > MAX_MB * 1024 * 1024);
    big.forEach((f) => toast.error(`${f.name} is larger than ${MAX_MB} MB`));
    const ok = files.filter((f) => f.size <= MAX_MB * 1024 * 1024);
    if (ok.length) upload.mutate(ok);
  };
  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        send(e.dataTransfer.files);
      }}
      className={cn(
        'flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors',
        dragging ? 'border-primary bg-accent/60' : 'border-border',
      )}
    >
      {upload.isPending ? (
        <Loader2 className="size-7 animate-spin text-primary" aria-hidden />
      ) : (
        <UploadCloud className="size-7 text-muted-foreground" aria-hidden />
      )}
      <p className="text-sm font-medium">Drop files here or</p>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => input.current?.click()}
        disabled={upload.isPending}
      >
        Choose files
      </Button>
      <p className="text-xs text-muted-foreground">
        PDF, DOCX, Markdown or TXT · up to {MAX_MB} MB each · unchanged files are skipped
      </p>
      <input
        ref={input}
        type="file"
        multiple
        accept={ACCEPT}
        className="sr-only"
        aria-label="Upload documents"
        data-testid="file-input"
        onChange={(e) => {
          send(e.target.files);
          e.target.value = '';
        }}
      />
    </div>
  );
}

function AddUrl({ kbId }: { kbId: string }) {
  const qc = useQueryClient();
  const [url, setUrl] = useState('');
  const [mode, setMode] = useState<'page' | 'sitemap'>('page');
  const add = useMutation({
    mutationFn: () => api<UploadResult[]>(`/kbs/${kbId}/urls`, { body: { url, mode } }),
    onSuccess: (r) => {
      summarize(r);
      setUrl('');
      void qc.invalidateQueries({ queryKey: qk.documents(kbId) });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <form
      className="flex h-full flex-col justify-center gap-3 rounded-xl border p-5"
      onSubmit={(e) => {
        e.preventDefault();
        add.mutate();
      }}
    >
      <div className="flex items-center gap-2 text-sm font-medium">
        <Globe className="size-4 text-muted-foreground" aria-hidden /> Add from the web
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="url">URL</Label>
        <Input
          id="url"
          type="url"
          required
          placeholder="https://docs.example.com/page"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
      </div>
      <div className="flex gap-2">
        <NativeSelect
          aria-label="URL type"
          value={mode}
          onChange={(e) => setMode(e.target.value as 'page' | 'sitemap')}
          className="w-40"
        >
          <option value="page">Single page</option>
          <option value="sitemap">Sitemap (≤ 50 pages)</option>
        </NativeSelect>
        <Button type="submit" loading={add.isPending} className="flex-1">
          <Link2 /> Add
        </Button>
      </div>
    </form>
  );
}

function StatusCell({ doc }: { doc: DocumentRow }) {
  const progress = pipelineProgress(doc.status, doc.failedStep);
  if (doc.status === 'READY') {
    return (
      <Badge variant="success">
        <CheckCircle2 className="size-3" aria-hidden /> Ready
      </Badge>
    );
  }
  return (
    <div className="space-y-1.5">
      {doc.status === 'FAILED' ? (
        <Badge variant="destructive">
          <AlertTriangle className="size-3" aria-hidden /> Failed at {doc.failedStep ?? 'parse'}
        </Badge>
      ) : (
        <Badge variant="default">
          <Loader2 className="size-3 animate-spin" aria-hidden />{' '}
          {doc.status === 'QUEUED' ? 'Queued' : `${PIPELINE[progress]?.label ?? doc.status}…`}
        </Badge>
      )}
      <ol className="flex gap-1" aria-label="Pipeline progress">
        {PIPELINE.map((p, i) => (
          <li
            key={p.step}
            title={p.label}
            className={cn(
              'h-1.5 w-6 rounded-full bg-muted',
              i < progress && 'bg-success',
              i === progress && doc.status !== 'FAILED' && 'animate-pulse bg-primary',
              i === progress && doc.status === 'FAILED' && 'bg-destructive',
            )}
          >
            <span className="sr-only">
              {p.label}:{' '}
              {i < progress
                ? 'done'
                : i === progress
                  ? doc.status === 'FAILED'
                    ? 'failed'
                    : 'running'
                  : 'pending'}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

function DocumentsTable({ kbId }: { kbId: string }) {
  const docs = useDocuments(kbId);
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: qk.documents(kbId) });
    void qc.invalidateQueries({ queryKey: qk.kbs });
  };
  const retry = useMutation({
    mutationFn: (id: string) => api(`/documents/${id}/retry`, { method: 'POST' }),
    onSuccess: refresh,
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (docs.isPending) return <Skeleton className="h-64" />;
  if (!docs.data?.length) {
    return (
      <EmptyState
        icon={FileText}
        title="No documents yet"
        description="Upload files, add a URL or sync a Google Drive folder. Each document is parsed, cleaned, chunked, embedded and indexed."
      />
    );
  }
  const processing = docs.data.filter((d) => isProcessing(d.status)).length;
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center justify-between border-b px-4 py-3 text-sm">
        <span className="font-medium">
          {docs.data.length} document{docs.data.length === 1 ? '' : 's'} ·{' '}
          {docs.data.reduce((n, d) => n + d.chunkCount, 0)} chunks
        </span>
        {processing > 0 && (
          <span
            className="inline-flex items-center gap-1.5 text-muted-foreground"
            aria-live="polite"
          >
            <Loader2 className="size-3.5 animate-spin" aria-hidden /> Processing {processing}
          </span>
        )}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2 font-medium">Document</th>
              <th className="px-4 py-2 font-medium">Status</th>
              <th className="px-4 py-2 text-right font-medium">Chunks</th>
              <th className="hidden px-4 py-2 font-medium lg:table-cell">Updated</th>
              <th className="px-4 py-2">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {docs.data.map((d) => (
              <tr key={d.id} data-testid="document-row" className="align-top">
                <td className="max-w-md px-4 py-3">
                  <div className="flex items-start gap-2">
                    {d.sourceType === 'URL' ? (
                      <Globe className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
                    ) : d.sourceType === 'DRIVE' ? (
                      <FolderSync className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                    ) : (
                      <FileText
                        className="mt-0.5 size-4 shrink-0 text-muted-foreground"
                        aria-hidden
                      />
                    )}
                    <div className="min-w-0">
                      <p className="truncate font-medium">{d.title}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {d.sourceType === 'URL'
                          ? d.uri
                          : d.sourceType === 'DRIVE'
                            ? `Google Drive · ${bytes(d.sizeBytes)}`
                            : `${d.uri} · ${bytes(d.sizeBytes)}`}
                        {d.pageCount ? ` · ${d.pageCount} page${d.pageCount === 1 ? '' : 's'}` : ''}
                      </p>
                      {d.error && (
                        <p className="mt-1 text-xs text-destructive" role="status">
                          {d.error}
                        </p>
                      )}
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3">
                  <StatusCell doc={d} />
                  {d.status === 'READY' && Object.keys(d.timings).length > 0 && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {Object.values(d.timings).reduce((a, b) => a + b, 0)} ms total
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">{d.chunkCount}</td>
                <td className="hidden px-4 py-3 text-muted-foreground lg:table-cell">
                  {formatDateTime(d.updatedAt)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    {d.status === 'FAILED' && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => retry.mutate(d.id)}
                        loading={retry.isPending && retry.variables === d.id}
                      >
                        <RotateCcw /> Retry
                      </Button>
                    )}
                    {d.sourceType === 'FILE' ? (
                      <Tooltip content={<>Open original</>}>
                        <Button asChild size="icon" variant="ghost" aria-label={`Open ${d.title}`}>
                          <a
                            href={`/api/v1/documents/${d.id}/file`}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <ExternalLink />
                          </a>
                        </Button>
                      </Tooltip>
                    ) : d.sourceType === 'DRIVE' ? (
                      <Tooltip content={<>Open in Google Drive</>}>
                        <Button
                          asChild
                          size="icon"
                          variant="ghost"
                          aria-label={`Open ${d.title} in Google Drive`}
                        >
                          <a href={d.uri} target="_blank" rel="noreferrer">
                            <ExternalLink />
                          </a>
                        </Button>
                      </Tooltip>
                    ) : (
                      <Button asChild size="icon" variant="ghost" aria-label={`Open ${d.uri}`}>
                        <a href={d.uri} target="_blank" rel="noreferrer">
                          <ExternalLink />
                        </a>
                      </Button>
                    )}
                    <ConfirmDialog
                      title={`Delete “${d.title}”?`}
                      description={
                        d.sourceType === 'DRIVE'
                          ? 'The document and its chunks are removed. It comes back on the next sync while the file is still in a synced Drive folder: move it out of the folder or stop syncing the folder to keep it out.'
                          : 'The document and all of its chunks are removed. Answers that cited it keep their text, but the citation can no longer be opened.'
                      }
                      confirmLabel="Delete"
                      onConfirm={async () => {
                        await api(`/documents/${d.id}`, { method: 'DELETE' });
                        toast.success('Document deleted');
                        refresh();
                      }}
                      trigger={
                        <Button size="icon" variant="ghost" aria-label={`Delete ${d.title}`}>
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
    </Card>
  );
}

export default function SourcesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const kb = useKb(id);
  useDriveFlagToast();
  return (
    <AdminGate>
      <div className="mx-auto max-w-6xl">
        <PageHeader
          title="Sources"
          description={kb.data ? `Documents that “${kb.data.name}” answers from.` : undefined}
        />
        <div className="mb-6 grid gap-4 lg:grid-cols-[3fr_2fr]">
          <Uploader kbId={id} />
          <AddUrl kbId={id} />
        </div>
        <DriveCard kbId={id} />
        <DocumentsTable kbId={id} />
      </div>
    </AdminGate>
  );
}
