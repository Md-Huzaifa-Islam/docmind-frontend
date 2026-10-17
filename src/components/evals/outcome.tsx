import { Check, Minus, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { pct } from '@/lib/format';
import type { EvalItem, EvalResult } from '@/lib/types';

/** Outcome of one eval question, with an icon + label (never colour alone). */
export function Outcome({
  item,
  r,
}: {
  item: EvalItem;
  r: Pick<EvalResult, 'refused' | 'correctness'>;
}) {
  if (!item.answerable) {
    return r.refused ? (
      <Badge variant="success">
        <Check className="size-3" aria-hidden /> Refused correctly
      </Badge>
    ) : (
      <Badge variant="destructive">
        <X className="size-3" aria-hidden /> Answered (should refuse)
      </Badge>
    );
  }
  if (r.refused) {
    return (
      <Badge variant="destructive">
        <X className="size-3" aria-hidden /> False refusal
      </Badge>
    );
  }
  return (
    <Badge variant={(r.correctness ?? 0) >= 0.5 ? 'success' : 'warning'}>
      {(r.correctness ?? 0) >= 0.5 ? (
        <Check className="size-3" aria-hidden />
      ) : (
        <Minus className="size-3" aria-hidden />
      )}{' '}
      Answered · {pct(r.correctness, 0)}
    </Badge>
  );
}

export function Hit({ hit }: { hit: boolean | null }) {
  if (hit === null) return <span className="text-muted-foreground">—</span>;
  return hit ? (
    <span className="inline-flex items-center gap-1 text-success">
      <Check className="size-3.5" aria-hidden /> hit
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-destructive">
      <X className="size-3.5" aria-hidden /> miss
    </span>
  );
}
