import { describe, expect, it } from 'vitest';
import { parseSseChunk, readSse, type SseEvent } from './sse';

describe('parseSseChunk', () => {
  it('parses complete events and keeps the partial rest', () => {
    const { events, rest } = parseSseChunk(
      'event: delta\ndata: {"text":"Hi"}\n\nevent: done\ndata: {"ok":tr',
    );
    expect(events).toEqual([{ event: 'delta', data: { text: 'Hi' } }]);
    expect(rest).toBe('event: done\ndata: {"ok":tr');
  });

  it('handles CRLF, default event names and non-JSON data', () => {
    const { events } = parseSseChunk('data: plain text\r\n\r\nevent: x\r\ndata: 1\r\n\r\n');
    expect(events).toEqual([
      { event: 'message', data: 'plain text' },
      { event: 'x', data: 1 },
    ]);
  });
});

describe('readSse', () => {
  it('reassembles events split across network chunks', async () => {
    const parts = [
      'event: meta\nda',
      'ta: {"conversationId":"c1"}\n',
      '\nevent: delta\ndata: {"text":" world"}\n\n',
    ];
    const stream = new ReadableStream({
      start(c) {
        parts.forEach((p) => c.enqueue(new TextEncoder().encode(p)));
        c.close();
      },
    });
    const seen: SseEvent[] = [];
    await readSse(new Response(stream), (e) => seen.push(e));
    expect(seen).toEqual([
      { event: 'meta', data: { conversationId: 'c1' } },
      { event: 'delta', data: { text: ' world' } },
    ]);
  });
});
