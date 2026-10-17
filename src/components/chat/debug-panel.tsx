import { ShieldAlert } from 'lucide-react';
import { ms } from '@/lib/format';
import type { Citation, RetrievalDebug } from '@/lib/types';
import { cn } from '@/lib/utils';

/** Retrieval internals for one answer: the query actually searched, stage timings, every
 * retrieved chunk with its vector/full-text ranks and fused score, and what validation changed. */
export function DebugPanel({ debug, citations }: { debug: RetrievalDebug; citations: Citation[] }) {
  const cited = new Set(citations.map((c) => c.chunkId));
  const timings = Object.entries(debug.timingsMs ?? {});
  return (
    <div className="rounded-lg border bg-muted/30 p-3 text-xs" data-testid="debug-panel">
      <dl className="mb-2 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-4">
        <div>
          <dt className="text-muted-foreground">Searched for</dt>
          <dd className="font-medium">{debug.standaloneQuery ?? '—'}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Best similarity / threshold</dt>
          <dd className="font-medium tabular-nums">
            {debug.bestSimilarity?.toFixed(3) ?? '—'} / {debug.threshold?.toFixed(2) ?? '—'}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Mode</dt>
          <dd className="font-medium">
            top-{debug.topK} · {debug.hybrid ? 'hybrid (vector + full-text, RRF)' : 'vector only'}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Outcome</dt>
          <dd className="font-medium">
            {debug.refusalReason
              ? `fallback (${debug.refusalReason.replaceAll('_', ' ')})`
              : 'answered'}
          </dd>
        </div>
      </dl>
      {timings.length > 0 && (
        <p className="mb-2 text-muted-foreground">
          {timings.map(([k, v]) => `${k} ${ms(v)}`).join(' · ')}
          {debug.firstTokenMs !== undefined &&
            debug.firstTokenMs !== null &&
            ` · first token ${ms(debug.firstTokenMs)}`}
        </p>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px]">
          <thead className="text-left text-muted-foreground">
            <tr>
              <th className="py-1 pr-2 font-medium">#</th>
              <th className="py-1 pr-2 font-medium">Chunk</th>
              <th className="py-1 pr-2 text-right font-medium">Cosine</th>
              <th className="py-1 pr-2 text-right font-medium">Vector rank</th>
              <th className="py-1 pr-2 text-right font-medium">FTS rank</th>
              <th className="py-1 text-right font-medium">RRF</th>
            </tr>
          </thead>
          <tbody>
            {(debug.chunks ?? []).map((c, i) => (
              <tr
                key={c.chunk_id}
                className={cn('border-t align-top', cited.has(c.chunk_id) && 'bg-primary/5')}
              >
                <td className="py-1 pr-2 tabular-nums">{i + 1}</td>
                <td className="py-1 pr-2">
                  <span className="font-medium">{c.document_title}</span>
                  {c.heading_path && (
                    <span className="text-muted-foreground"> · {c.heading_path}</span>
                  )}
                  {cited.has(c.chunk_id) && (
                    <span className="ml-1 rounded bg-primary/15 px-1 text-primary">cited</span>
                  )}
                  {c.suspicious && (
                    <span
                      className="ml-1 inline-flex items-center gap-0.5 rounded bg-destructive/12 px-1 text-destructive"
                      title="Contains text that looks like instructions to an AI; it is treated as data and ignored."
                    >
                      <ShieldAlert className="size-3" aria-hidden /> injection-like text
                    </span>
                  )}
                  <p className="line-clamp-2 text-muted-foreground">{c.text}</p>
                </td>
                <td className="py-1 pr-2 text-right tabular-nums">{c.similarity.toFixed(3)}</td>
                <td className="py-1 pr-2 text-right tabular-nums">{c.vector_rank ?? '—'}</td>
                <td className="py-1 pr-2 text-right tabular-nums">{c.fts_rank ?? '—'}</td>
                <td className="py-1 text-right tabular-nums">{c.rrf_score.toFixed(4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {debug.validation &&
        (debug.validation.removedMarkers.length > 0 ||
          debug.validation.droppedSentences.length > 0) && (
          <div className="mt-2 border-t pt-2">
            <p className="font-medium">Citation validator</p>
            {debug.validation.removedMarkers.length > 0 && (
              <p>
                Removed invalid markers:{' '}
                {debug.validation.removedMarkers.map((m) => `[${m}]`).join(' ')}
              </p>
            )}
            {debug.validation.droppedSentences.map((s) => (
              <p key={s} className="text-muted-foreground">
                Dropped uncited: “{s}”
              </p>
            ))}
          </div>
        )}
    </div>
  );
}
