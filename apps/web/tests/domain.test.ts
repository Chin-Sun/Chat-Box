import { describe, expect, it } from 'vitest';
import {
  addTurn,
  appendDelta,
  finishAssistant,
  isStreaming,
  newConversation,
  normalizeLoaded,
  rebindAgent,
  removeConversation,
  sortedByRecent,
  titleFrom,
  TITLE_MAX_CHARS,
  DEFAULT_TITLE,
} from '../src/domain/conversations';

const ids = { userMessageId: 'u1', assistantMessageId: 'a1' };

describe('conversations domain', () => {
  it('addTurn appends user + streaming assistant, titles from first message, never mutates', () => {
    const base = [newConversation('c1', 'A', 0)];
    const next = addTurn(base, 'c1', '  你好   世界 ', ids, 5);
    expect(base[0]!.messages).toHaveLength(0);
    const c = next[0]!;
    expect(c.title).toBe('你好 世界');
    expect(c.messages.map((m) => [m.role, m.status])).toEqual([
      ['user', 'done'],
      ['assistant', 'streaming'],
    ]);
    expect(isStreaming(c)).toBe(true);
  });

  it('keeps the title on later turns', () => {
    let l = addTurn([newConversation('c1', 'A', 0)], 'c1', 'first', ids, 1);
    l = addTurn(l, 'c1', 'second', { userMessageId: 'u2', assistantMessageId: 'a2' }, 2);
    expect(l[0]!.title).toBe('first');
  });

  it('titleFrom truncates and falls back for blank text', () => {
    expect(titleFrom('x'.repeat(TITLE_MAX_CHARS + 5))).toBe(`${'x'.repeat(TITLE_MAX_CHARS)}…`);
    expect(titleFrom('   ')).toBe(DEFAULT_TITLE);
  });

  it('appendDelta and finishAssistant update only the target message', () => {
    let l = addTurn([newConversation('c1', 'A', 0)], 'c1', 'q', ids, 1);
    l = appendDelta(l, 'c1', 'a1', 'ab');
    l = appendDelta(l, 'c1', 'a1', 'cd');
    l = finishAssistant(l, 'c1', 'a1', 'error', 'boom', 9);
    const [user, bot] = l[0]!.messages;
    expect(user!.content).toBe('q');
    expect(bot).toMatchObject({ content: 'abcd', status: 'error', errorText: 'boom' });
    expect(l[0]!.updatedAtMs).toBe(9);
  });

  it('rebind, remove and sort', () => {
    const a = { ...newConversation('a', 'A', 0), updatedAtMs: 1 };
    const b = { ...newConversation('b', 'A', 0), updatedAtMs: 2 };
    expect(sortedByRecent([a, b]).map((c) => c.id)).toEqual(['b', 'a']);
    expect(rebindAgent([a], 'a', 'Z')[0]!.agentId).toBe('Z');
    expect(removeConversation([a, b], 'a').map((c) => c.id)).toEqual(['b']);
  });

  it('normalizeLoaded marks orphaned streaming messages as stopped', () => {
    const l = addTurn([newConversation('c1', 'A', 0)], 'c1', 'q', ids, 1);
    expect(normalizeLoaded(l)[0]!.messages[1]!.status).toBe('stopped');
  });
});
