import { describe, expect, it } from 'vitest';
import { interpretFrame } from '../src/adapters/coze/events';
import { createSseParser, type SseFrame } from '../src/adapters/coze/sse';

function parse(chunks: string[]): SseFrame[] {
  const out: SseFrame[] = [];
  const p = createSseParser((f) => out.push(f));
  chunks.forEach((c) => p.push(c));
  p.end();
  return out;
}

describe('sse parser', () => {
  it('handles frames split at arbitrary byte boundaries', () => {
    const raw = 'event: a\ndata: {"x":1}\n\nevent: b\ndata: two\n\n';
    for (let i = 1; i < raw.length; i++) {
      expect(parse([raw.slice(0, i), raw.slice(i)])).toEqual([
        { event: 'a', data: '{"x":1}' },
        { event: 'b', data: 'two' },
      ]);
    }
  });
  it('supports CRLF, multi-line data, comments and a missing final blank line', () => {
    expect(parse([': ping\r\nevent: m\r\ndata: l1\r\ndata: l2\r\n\r\ndata: tail'])).toEqual([
      { event: 'm', data: 'l1\nl2' },
      { event: 'message', data: 'tail' },
    ]);
  });
});

describe('interpretFrame', () => {
  const delta = (o: object) => JSON.stringify({ role: 'assistant', type: 'answer', ...o });
  it('returns text only for assistant answers', () => {
    expect(interpretFrame('conversation.message.delta', delta({ content: 'hi' }))).toEqual({
      kind: 'delta',
      text: 'hi',
    });
    expect(
      interpretFrame('conversation.message.delta', delta({ type: 'follow_up', content: 'x' })).kind,
    ).toBe('ignore');
    expect(
      interpretFrame('conversation.message.delta', delta({ type: 'verbose', content: 'x' })).kind,
    ).toBe('ignore');
  });
  it('flags unparsable delta as protocol error', () => {
    const r = interpretFrame('conversation.message.delta', '{oops');
    expect(r).toMatchObject({ kind: 'error', error: { code: 'protocol' } });
  });
  it('maps completion, failure, requires_action and unknown events', () => {
    expect(interpretFrame('conversation.chat.completed', '{}').kind).toBe('completed');
    expect(
      interpretFrame('conversation.chat.failed', '{"last_error":{"msg":"quota"}}'),
    ).toMatchObject({
      kind: 'error',
      error: { code: 'backend', message: 'quota' },
    });
    expect(interpretFrame('conversation.error', '{"msg":"bad"}')).toMatchObject({
      error: { message: 'bad' },
    });
    expect(interpretFrame('conversation.chat.required_action', '{}')).toMatchObject({
      kind: 'error',
    });
    expect(interpretFrame('conversation.chat.expired', '{}')).toMatchObject({ kind: 'error' });
    expect(interpretFrame('conversation.chat.cancelled', '{}')).toMatchObject({ kind: 'error' });
    expect(interpretFrame('conversation.stream.done', '[DONE]').kind).toBe('ignore');
    expect(interpretFrame('conversation.chat.created', '{}').kind).toBe('ignore');
  });
});
