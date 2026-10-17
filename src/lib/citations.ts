/**
 * Answers carry citation markers like `[1]` or `[2][3]`. For markdown rendering they are
 * turned into links `[1](#cite-1)` that a custom link component renders as clickable chips.
 * Markers that don't match a known citation are left as plain text.
 */
export function linkCitations(text: string, markers: number[]): string {
  const known = new Set(markers);
  return text.replace(/\[(\d{1,3})\](?!\()/g, (match, n: string) =>
    known.has(Number(n)) ? `[${n}](#cite-${n})` : match,
  );
}

export function citationMarker(href: string | undefined): number | null {
  const m = href?.match(/^#cite-(\d{1,3})$/);
  return m ? Number(m[1]) : null;
}

/** Splits the source-viewer context into before / highlighted passage / after. */
export function splitHighlight(text: string, start: number, end: number): [string, string, string] {
  const s = Math.max(0, Math.min(start, text.length));
  const e = Math.max(s, Math.min(end, text.length));
  return [text.slice(0, s), text.slice(s, e), text.slice(e)];
}
