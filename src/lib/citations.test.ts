import { describe, expect, it } from 'vitest';
import { citationMarker, linkCitations, splitHighlight } from './citations';

describe('linkCitations', () => {
  it('links known markers and leaves unknown ones as text', () => {
    expect(linkCitations('Refunds take 30 days [1][2]. Other [9].', [1, 2])).toBe(
      'Refunds take 30 days [1](#cite-1)[2](#cite-2). Other [9].',
    );
  });

  it('does not touch existing markdown links', () => {
    expect(linkCitations('See [1](https://x.dev) and [1].', [1])).toBe(
      'See [1](https://x.dev) and [1](#cite-1).',
    );
  });
});

describe('citationMarker', () => {
  it('reads cite hrefs only', () => {
    expect(citationMarker('#cite-3')).toBe(3);
    expect(citationMarker('https://example.com')).toBeNull();
    expect(citationMarker(undefined)).toBeNull();
  });
});

describe('splitHighlight', () => {
  it('splits around the passage and clamps bad offsets', () => {
    expect(splitHighlight('abcdef', 2, 4)).toEqual(['ab', 'cd', 'ef']);
    expect(splitHighlight('abc', -5, 99)).toEqual(['', 'abc', '']);
    expect(splitHighlight('abc', 2, 1)).toEqual(['ab', '', 'c']);
  });
});
