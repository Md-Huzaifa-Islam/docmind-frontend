import type { DocStatus } from './types';

export const pct = (v: number | null | undefined, digits = 1) =>
  v === null || v === undefined ? '—' : `${(v * 100).toFixed(digits)}%`;

export const ms = (v: number | null | undefined) =>
  v === null || v === undefined
    ? '—'
    : v < 1000
      ? `${Math.round(v)} ms`
      : `${(v / 1000).toFixed(1)} s`;

export function bytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export const usd = (v: number | null | undefined) =>
  v === null || v === undefined ? '—' : `$${v < 0.01 && v > 0 ? v.toFixed(4) : v.toFixed(2)}`;

/** Pipeline steps in order, with the status each one sets. */
export const PIPELINE: { step: string; status: DocStatus; label: string }[] = [
  { step: 'parse', status: 'PARSING', label: 'Parse' },
  { step: 'clean', status: 'CLEANING', label: 'Clean' },
  { step: 'chunk', status: 'CHUNKING', label: 'Chunk' },
  { step: 'embed', status: 'EMBEDDING', label: 'Embed' },
  { step: 'index', status: 'INDEXING', label: 'Index' },
];

export const isProcessing = (s: DocStatus) => s !== 'READY' && s !== 'FAILED';

/** Index of the pipeline step currently running (or that failed); -1 when queued, 5 when ready. */
export function pipelineProgress(status: DocStatus, failedStep: string | null): number {
  if (status === 'READY') return PIPELINE.length;
  if (status === 'QUEUED') return -1;
  if (status === 'FAILED')
    return Math.max(
      0,
      PIPELINE.findIndex((p) => p.step === failedStep),
    );
  return PIPELINE.findIndex((p) => p.status === status);
}

/** Signed delta for metric comparisons, e.g. "+4.2 pts" or "−12 ms". */
export function delta(v: number | null | undefined, kind: 'pct' | 'ms' | 'usd'): string {
  if (v === null || v === undefined) return '—';
  const sign = v > 0 ? '+' : v < 0 ? '−' : '±';
  const a = Math.abs(v);
  if (kind === 'pct') return `${sign}${(a * 100).toFixed(1)} pts`;
  if (kind === 'ms') return `${sign}${Math.round(a)} ms`;
  return `${sign}$${a.toFixed(4)}`;
}
