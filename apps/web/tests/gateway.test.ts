import { describe, expect, it } from 'vitest';
import { createCozeGateway } from '../src/adapters/coze/gateway';
import type { StreamEvent } from '../src/contracts/chat';
import { AGENT_A } from './fakes';

const enc = new TextEncoder();
const sse = (event: string, data: object) => `event:${event}\ndata:${JSON.stringify(data)}\n\n`;

function streamResponse(parts: string[], status = 200): Response {
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      parts.forEach((p) => c.enqueue(enc.encode(p)));
      c.close();
    },
  });
  return new Response(body, { status });
}

const answer = (content: string) =>
  sse('conversation.message.delta', { role: 'assistant', type: 'answer', content });
const req = { agent: AGENT_A, remoteConversationId: 'r1', userText: 'hi' };

function gw(fetchFn: typeof fetch) {
  return createCozeGateway({ baseUrl: '/coze/', userId: 'u-1', fetchFn });
}

describe('coze gateway', () => {
  it('creates a conversation and returns its id', async () => {
    let url = '';
    const g = gw((async (u: string) => {
      url = u;
      return Response.json({ code: 0, data: { id: '7300' } });
    }) as unknown as typeof fetch);
    const r = await g.createRemoteConversation(new AbortController().signal);
    expect(r).toEqual({ ok: true, value: '7300' });
    expect(url).toBe('/coze/v1/conversation/create');
  });

  it('reports backend envelope errors and missing ids', async () => {
    const bad = gw((async () =>
      Response.json({ code: 4000, msg: 'nope' })) as unknown as typeof fetch);
    expect(await bad.createRemoteConversation(new AbortController().signal)).toMatchObject({
      ok: false,
      error: { code: 'backend', message: 'nope' },
    });
    const noId = gw((async () => Response.json({ code: 0, data: {} })) as unknown as typeof fetch);
    expect(await noId.createRemoteConversation(new AbortController().signal)).toMatchObject({
      error: { code: 'protocol' },
    });
  });

  it('streams deltas, sends bot/user/stream fields, and requires a completed event', async () => {
    let sent: { url: string; body: Record<string, unknown> } | null = null;
    const g = gw((async (u: string, init: RequestInit) => {
      sent = { url: u, body: JSON.parse(String(init.body)) };
      return streamResponse([answer('He'), answer('llo'), sse('conversation.chat.completed', {})]);
    }) as unknown as typeof fetch);
    const events: StreamEvent[] = [];
    const r = await g.streamReply(req, (e) => events.push(e), new AbortController().signal);
    expect(r.ok).toBe(true);
    expect(
      events
        .filter((e) => e.type === 'delta')
        .map((e) => (e as { text: string }).text)
        .join(''),
    ).toBe('Hello');
    expect(sent!.url).toBe('/coze/v3/chat?conversation_id=r1');
    expect(sent!.body).toMatchObject({ bot_id: '1', user_id: 'u-1', stream: true });
  });

  it('fails when the stream ends without completion', async () => {
    const g = gw((async () => streamResponse([answer('partial')])) as unknown as typeof fetch);
    const r = await g.streamReply(req, () => {}, new AbortController().signal);
    expect(r).toMatchObject({ ok: false, error: { code: 'protocol' } });
  });

  it('surfaces chat.failed, auth and network errors', async () => {
    const failed = gw((async () =>
      streamResponse([
        sse('conversation.chat.failed', { last_error: { msg: 'quota' } }),
      ])) as unknown as typeof fetch);
    expect(await failed.streamReply(req, () => {}, new AbortController().signal)).toMatchObject({
      error: { code: 'backend', message: 'quota' },
    });
    const unauth = gw((async () => new Response('', { status: 401 })) as unknown as typeof fetch);
    expect(await unauth.streamReply(req, () => {}, new AbortController().signal)).toMatchObject({
      error: { code: 'auth' },
    });
    const down = gw((async () => {
      throw new TypeError('fetch failed');
    }) as unknown as typeof fetch);
    expect(await down.streamReply(req, () => {}, new AbortController().signal)).toMatchObject({
      error: { code: 'network' },
    });
  });

  it('maps an aborted request to code aborted', async () => {
    const g = gw((async () => {
      throw new DOMException('x', 'AbortError');
    }) as unknown as typeof fetch);
    expect(await g.streamReply(req, () => {}, new AbortController().signal)).toMatchObject({
      error: { code: 'aborted' },
    });
  });
});
