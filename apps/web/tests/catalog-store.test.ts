import { describe, expect, it } from 'vitest';
import { createJsonCatalog, parseAgents } from '../src/adapters/coze/catalog';
import {
  CORRUPT_BACKUP_KEY,
  createLocalStore,
  loadOrCreateUserId,
  STORAGE_KEY,
} from '../src/adapters/storage/localStore';
import { addTurn, newConversation } from '../src/domain/conversations';

describe('parseAgents (fail-closed)', () => {
  it('accepts a valid list', () => {
    const r = parseAgents({ agents: [{ name: 'A', botId: '123', description: 'd' }] });
    expect(r).toMatchObject({ ok: true, value: [{ id: '123', name: 'A', botId: '123' }] });
  });
  it.each([
    [null],
    [{}],
    [{ agents: [] }],
    [{ agents: [{ botId: '1' }] }],
    [{ agents: [{ name: 'A', botId: 'abc' }] }],
    [
      {
        agents: [
          { name: 'A', botId: '1' },
          { name: 'B', botId: '1' },
        ],
      },
    ],
  ])('rejects %j with a config error', (raw) => {
    expect(parseAgents(raw)).toMatchObject({ ok: false, error: { code: 'config' } });
  });
  it('catalog reports HTTP and JSON failures as config errors', async () => {
    const notFound = createJsonCatalog(
      '/agents.json',
      (async () => new Response('', { status: 404 })) as unknown as typeof fetch,
    );
    expect(await notFound.list(new AbortController().signal)).toMatchObject({
      error: { code: 'config' },
    });
    const html = createJsonCatalog(
      '/agents.json',
      (async () => new Response('<html>')) as unknown as typeof fetch,
    );
    expect(await html.list(new AbortController().signal)).toMatchObject({
      error: { code: 'config' },
    });
  });
});

describe('local store', () => {
  it('round-trips conversations', () => {
    const store = createLocalStore(window.localStorage);
    window.localStorage.clear();
    expect(store.load()).toEqual({ ok: true, value: [] });
    const c = addTurn(
      [newConversation('c', 'A', 0)],
      'c',
      'hi',
      { userMessageId: 'u', assistantMessageId: 'a' },
      1,
    );
    expect(store.save(c).ok).toBe(true);
    expect(store.load()).toEqual({ ok: true, value: c });
  });
  it('reports corrupt data, keeps it and backs it up', () => {
    window.localStorage.setItem(STORAGE_KEY, '{not json');
    const r = createLocalStore(window.localStorage).load();
    expect(r).toMatchObject({ ok: false, error: { code: 'storage' } });
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('{not json');
    expect(window.localStorage.getItem(CORRUPT_BACKUP_KEY)).toBe('{not json');
  });
  it('reports a write failure', () => {
    const full = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    } as unknown as Storage;
    expect(createLocalStore(full).save([])).toMatchObject({ error: { code: 'storage' } });
  });
  it('user id is stable and survives blocked storage', () => {
    window.localStorage.clear();
    const a = loadOrCreateUserId(window.localStorage, () => 'x');
    expect(loadOrCreateUserId(window.localStorage, () => 'y')).toBe(a);
    const blocked = {
      getItem: () => {
        throw new Error('no');
      },
    } as unknown as Storage;
    expect(loadOrCreateUserId(blocked, () => 'z')).toBe('web-z');
  });
});
