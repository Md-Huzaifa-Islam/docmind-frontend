import { describe, expect, it } from 'vitest';
import { excerpt, parseAnswer, randomId, readableOn } from './format';

describe('parseAnswer', () => {
  it('splits text and known citation markers', () => {
    expect(parseAnswer('Refunds take 30 days [1][2]. Other [9].', [1, 2])).toEqual([
      {
        kind: 'p',
        segments: [
          { type: 'text', value: 'Refunds take 30 days ' },
          { type: 'cite', marker: 1 },
          { type: 'cite', marker: 2 },
          { type: 'text', value: '. Other [9].' },
        ],
      },
    ]);
  });

  it('turns bullet lines into list items and strips light markdown', () => {
    const blocks = parseAnswer('Steps:\n- Open **Settings** [1].\n2. Paste the `URL` [2].', [1, 2]);
    expect(blocks.map((b) => b.kind)).toEqual(['p', 'li', 'li']);
    expect(blocks[1]!.segments[0]).toEqual({ type: 'text', value: 'Open Settings ' });
    expect(blocks[2]!.segments[0]).toEqual({ type: 'text', value: 'Paste the URL ' });
  });

  it('keeps markup as plain text (rendered with textContent)', () => {
    expect(parseAnswer('<img src=x onerror=alert(1)>', [])[0]!.segments).toEqual([
      { type: 'text', value: '<img src=x onerror=alert(1)>' },
    ]);
  });
});

describe('excerpt', () => {
  it('pads around the passage with ellipses', () => {
    const text = 'a'.repeat(300) + 'PASSAGE' + 'b'.repeat(300);
    const [before, passage, after] = excerpt(text, 300, 307, 10);
    expect(passage).toBe('PASSAGE');
    expect(before).toBe('…' + 'a'.repeat(10));
    expect(after).toBe('b'.repeat(10) + '…');
  });
});

describe('readableOn', () => {
  it('picks white on dark brand colours and dark text on light ones', () => {
    expect(readableOn('#4f46e5')).toBe('#ffffff');
    expect(readableOn('#fde047')).toBe('#111827');
    expect(readableOn('nonsense')).toBe('#ffffff');
  });
});

describe('randomId', () => {
  it('is a valid anon id', () => {
    expect(randomId()).toMatch(/^anon_[0-9a-f]{24}$/);
  });
});
