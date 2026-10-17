'use client';

import { useMutation } from '@tanstack/react-query';
import { AlertTriangle, Info, LifeBuoy, ThumbsDown, ThumbsUp } from 'lucide-react';
import { memo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tooltip } from '@/components/ui/tooltip';
import { api, errorMessage } from '@/lib/api';
import { citationMarker, linkCitations } from '@/lib/citations';
import { ms } from '@/lib/format';
import type { ChatMessage, Citation } from '@/lib/types';
import { cn } from '@/lib/utils';
import { DebugPanel } from './debug-panel';

export function ConfidenceBadge({
  label,
  score,
}: {
  label: ChatMessage['confidenceLabel'];
  score: number | null;
}) {
  if (!label) return null;
  const variant = label === 'High' ? 'success' : label === 'Medium' ? 'warning' : 'destructive';
  return (
    <Tooltip
      className="max-w-64"
      content={
        <>
          Score {score?.toFixed(2) ?? '—'}: 60% retrieval strength (best similarity vs. the refusal
          threshold) + 40% share of sentences with valid citations.
        </>
      }
    >
      <Badge variant={variant} tabIndex={0} data-testid="confidence">
        {label} confidence
      </Badge>
    </Tooltip>
  );
}

function CitationChip({
  citation,
  active,
  onOpen,
}: {
  citation: Citation;
  active: boolean;
  onOpen: (c: Citation) => void;
}) {
  return (
    <Tooltip
      className="max-w-72"
      content={
        <>
          <span className="font-medium">{citation.documentTitle}</span>
          {citation.headingPath && (
            <span className="block text-xs opacity-80">{citation.headingPath}</span>
          )}
          {citation.pageNumber && (
            <span className="block text-xs opacity-80">Page {citation.pageNumber}</span>
          )}
        </>
      }
    >
      <button
        type="button"
        onClick={() => onOpen(citation)}
        data-testid="citation-chip"
        aria-label={`Source ${citation.marker}: ${citation.documentTitle}`}
        className={cn(
          'mx-0.5 inline-flex h-5 min-w-5 -translate-y-px items-center justify-center rounded-md border px-1 align-middle text-[11px] font-semibold tabular-nums transition-colors',
          active
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-primary/30 bg-primary/10 text-primary hover:bg-primary/20',
        )}
      >
        {citation.marker}
      </button>
    </Tooltip>
  );
}

export const Answer = memo(function Answer({
  content,
  citations,
  activeChunkId,
  onOpen,
}: {
  content: string;
  citations: Citation[];
  activeChunkId?: string | null;
  onOpen: (c: Citation) => void;
}) {
  const byMarker = new Map(citations.map((c) => [c.marker, c]));
  return (
    <div className="prose-answer space-y-2 text-[15px] leading-relaxed [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5 [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:text-[13px]">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children }) => {
            const marker = citationMarker(href);
            const c = marker !== null ? byMarker.get(marker) : undefined;
            if (c)
              return (
                <CitationChip citation={c} active={activeChunkId === c.chunkId} onOpen={onOpen} />
              );
            return (
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                className="text-primary underline underline-offset-2"
              >
                {children}
              </a>
            );
          },
        }}
      >
        {linkCitations(
          content,
          citations.map((c) => c.marker),
        )}
      </ReactMarkdown>
    </div>
  );
});

function Feedback({ message }: { message: ChatMessage }) {
  const [rating, setRating] = useState<number | null>(message.feedback ?? null);
  const [asking, setAsking] = useState(false);
  const [comment, setComment] = useState('');
  const send = useMutation({
    mutationFn: (body: { rating: number; comment?: string }) =>
      api(`/messages/${message.id}/feedback`, { body }),
    onSuccess: (_, body) => {
      setRating(body.rating);
      setAsking(false);
      toast.success('Thanks for the feedback');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <div className="flex flex-wrap items-center gap-1">
      <Button
        size="icon"
        variant="ghost"
        className={cn('size-7', rating === 1 && 'text-success')}
        aria-label="Helpful"
        aria-pressed={rating === 1}
        onClick={() => send.mutate({ rating: 1 })}
      >
        <ThumbsUp className="!size-3.5" />
      </Button>
      <Button
        size="icon"
        variant="ghost"
        className={cn('size-7', rating === -1 && 'text-destructive')}
        aria-label="Not helpful"
        aria-pressed={rating === -1}
        onClick={() => setAsking((v) => !v)}
      >
        <ThumbsDown className="!size-3.5" />
      </Button>
      {asking && (
        <form
          className="flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            send.mutate({ rating: -1, comment: comment.trim() || undefined });
          }}
        >
          <Input
            autoFocus
            className="h-7 w-56 text-xs"
            placeholder="What was wrong? (optional)"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            aria-label="Feedback comment"
            maxLength={2000}
          />
          <Button size="sm" className="h-7" type="submit" loading={send.isPending}>
            Send
          </Button>
        </form>
      )}
    </div>
  );
}

export function AssistantMessage({
  message,
  streaming,
  activeChunkId,
  debug,
  supportUrl,
  onOpen,
}: {
  message: ChatMessage;
  streaming?: boolean;
  activeChunkId?: string | null;
  debug: boolean;
  supportUrl?: string | null;
  onOpen: (c: Citation) => void;
}) {
  return (
    <div className="group space-y-2" data-testid="assistant-message">
      {message.refused ? (
        <div className="flex gap-2 rounded-lg border border-dashed bg-muted/40 px-3 py-2.5 text-[15px]">
          <Info className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <div className="space-y-1.5">
            <p data-testid="fallback">{message.content}</p>
            {supportUrl && !streaming && (
              <a
                href={supportUrl}
                className="inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
              >
                <LifeBuoy className="size-3.5" aria-hidden /> Contact support
              </a>
            )}
          </div>
        </div>
      ) : (
        <Answer
          content={message.content}
          citations={message.citations}
          activeChunkId={activeChunkId}
          onOpen={onOpen}
        />
      )}
      {streaming ? (
        <span
          className="inline-block h-4 w-1.5 animate-pulse rounded-sm bg-primary align-middle"
          aria-hidden
        />
      ) : (
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <ConfidenceBadge label={message.confidenceLabel} score={message.confidence} />
          {message.citations.length > 0 && (
            <span>
              {message.citations.length} source{message.citations.length > 1 ? 's' : ''}
            </span>
          )}
          {message.latencyMs !== null && <span>{ms(message.latencyMs)}</span>}
          {message.retrievalDebug?.validation &&
            message.retrievalDebug.validation.removedMarkers.length > 0 && (
              <span className="inline-flex items-center gap-1 text-warning">
                <AlertTriangle className="size-3" aria-hidden />{' '}
                {message.retrievalDebug.validation.removedMarkers.length} invalid citation(s)
                removed
              </span>
            )}
          <span className="ml-auto">
            <Feedback message={message} />
          </span>
        </div>
      )}
      {debug && message.retrievalDebug && (
        <DebugPanel debug={message.retrievalDebug} citations={message.citations} />
      )}
    </div>
  );
}
