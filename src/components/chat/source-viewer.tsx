'use client';

import { ExternalLink, FileText, FolderSync, Globe, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { errorMessage } from '@/lib/api';
import { splitHighlight } from '@/lib/citations';
import { useChunk } from '@/lib/queries';
import type { Citation } from '@/lib/types';

/** Side panel that shows a cited passage highlighted inside its page (PDF) or section. */
export function SourceViewer({ citation, onClose }: { citation: Citation; onClose: () => void }) {
  const chunk = useChunk(citation.chunkId);
  const mark = useRef<HTMLElement>(null);

  useEffect(() => {
    if (chunk.data) mark.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [chunk.data]);

  const data = chunk.data;
  const [before, passage, after] = data
    ? splitHighlight(data.context.text, data.context.highlightStart, data.context.highlightEnd)
    : ['', '', ''];
  const original = data
    ? data.fileUrl
      ? `${data.fileUrl}${data.mime === 'application/pdf' && data.pageNumber ? `#page=${data.pageNumber}` : ''}`
      : data.sourceType === 'URL' || data.sourceType === 'DRIVE'
        ? data.uri
        : null
    : null;

  return (
    <section
      aria-label="Source viewer"
      data-testid="source-viewer"
      className="flex h-full min-h-0 flex-col"
    >
      <header className="flex items-start gap-3 border-b px-4 py-3">
        <div className="flex size-8 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground">
          {data?.sourceType === 'URL' ? (
            <Globe className="size-4" aria-hidden />
          ) : data?.sourceType === 'DRIVE' ? (
            <FolderSync className="size-4" aria-hidden />
          ) : (
            <FileText className="size-4" aria-hidden />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">Source [{citation.marker}]</p>
          <h2 className="truncate font-semibold" title={citation.documentTitle}>
            {citation.documentTitle}
          </h2>
          <p className="truncate text-xs text-muted-foreground">
            {citation.headingPath || 'Document'}
            {citation.pageNumber
              ? ` · page ${citation.pageNumber}${data?.pageCount ? ` of ${data.pageCount}` : ''}`
              : ''}
          </p>
        </div>
        <Button size="icon" variant="ghost" onClick={onClose} aria-label="Close source viewer">
          <X />
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {chunk.isPending ? (
          <div className="space-y-2">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-4/5" />
          </div>
        ) : chunk.isError ? (
          <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
            {errorMessage(chunk.error)}
          </p>
        ) : (
          <article className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
            {data?.context.truncatedBefore && <span aria-hidden>… </span>}
            {before}
            <mark
              ref={mark}
              className="source-highlight text-foreground"
              data-testid="source-highlight"
            >
              {passage}
            </mark>
            {after}
            {data?.context.truncatedAfter && <span aria-hidden> …</span>}
          </article>
        )}
      </div>
      {original && (
        <footer className="border-t px-4 py-3">
          <Button asChild variant="outline" size="sm" className="w-full">
            <a href={original} target="_blank" rel="noreferrer">
              <ExternalLink />
              {data?.mime === 'application/pdf' && data.pageNumber
                ? `Open PDF at page ${data.pageNumber}`
                : data?.sourceType === 'DRIVE'
                  ? 'Open in Google Drive'
                  : 'Open original'}
            </a>
          </Button>
        </footer>
      )}
    </section>
  );
}
