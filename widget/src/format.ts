/** Pure helpers for the widget (unit-tested; no DOM). */

export type Segment = { type: 'text'; value: string } | { type: 'cite'; marker: number };
export interface Block {
  kind: 'p' | 'li';
  segments: Segment[];
}

/** Splits an answer into paragraphs / list items, each a run of text and citation markers.
 * Only markers present in `known` become citations; others stay text. Light markdown
 * (`**bold**`, backticks) is stripped to plain text. */
export function parseAnswer(text: string, known: number[]): Block[] {
  const set = new Set(known);
  const blocks: Block[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const li = /^([-*•]|\d+[.)])\s+/.exec(line);
    const body = (li ? line.slice(li[0].length) : line)
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1');
    const segments: Segment[] = [];
    let last = 0;
    for (const m of body.matchAll(/\[(\d{1,3})\]/g)) {
      const n = Number(m[1]);
      if (!set.has(n)) continue;
      if (m.index! > last) segments.push({ type: 'text', value: body.slice(last, m.index) });
      segments.push({ type: 'cite', marker: n });
      last = m.index! + m[0].length;
    }
    if (last < body.length) segments.push({ type: 'text', value: body.slice(last) });
    blocks.push({ kind: li ? 'li' : 'p', segments });
  }
  return blocks;
}

/** A short excerpt around the highlighted passage: [before, passage, after]. */
export function excerpt(
  text: string,
  start: number,
  end: number,
  pad = 160,
): [string, string, string] {
  const s = Math.max(0, Math.min(start, text.length));
  const e = Math.max(s, Math.min(end, text.length));
  const from = Math.max(0, s - pad);
  const to = Math.min(text.length, e + pad);
  return [
    (from > 0 ? '…' : '') + text.slice(from, s),
    text.slice(s, e),
    text.slice(e, to) + (to < text.length ? '…' : ''),
  ];
}

/** Black or white text, whichever reads better on the brand colour (WCAG relative luminance). */
export function readableOn(hex: string): '#ffffff' | '#111827' {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#ffffff';
  const n = parseInt(m[1]!, 16);
  const channel = (c: number) => {
    const v = c / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  const lum =
    0.2126 * channel((n >> 16) & 255) +
    0.7152 * channel((n >> 8) & 255) +
    0.0722 * channel(n & 255);
  return lum > 0.4 ? '#111827' : '#ffffff';
}

export function randomId(): string {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  return 'anon_' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}
