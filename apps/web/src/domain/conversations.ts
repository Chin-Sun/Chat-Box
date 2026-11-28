/**
 * Responsibility: pure state transitions over the conversation list
 * (create, append, stream deltas, finish, rebind agent, normalize on load).
 * Not responsible: I/O, React, id/time generation (callers inject them).
 * Key exports: newConversation, addTurn, appendDelta, finishAssistant, normalizeLoaded.
 * Why: every function returns a new value and never mutates, so React state
 * updates and tests share one source of truth for conversation rules.
 */
import type { ChatMessage, Conversation, MessageStatus } from '../contracts/chat';

export const TITLE_MAX_CHARS = 24;
export const DEFAULT_TITLE = '新对话';

export function newConversation(id: string, agentId: string, nowMs: number): Conversation {
  return {
    id,
    agentId,
    title: DEFAULT_TITLE,
    remoteId: null,
    messages: [],
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
  };
}

export function titleFrom(text: string): string {
  const oneLine = text.replace(/\s+/g, ' ').trim();
  if (oneLine === '') return DEFAULT_TITLE;
  return oneLine.length > TITLE_MAX_CHARS ? `${oneLine.slice(0, TITLE_MAX_CHARS)}…` : oneLine;
}

function mapConversation(
  list: Conversation[],
  id: string,
  fn: (c: Conversation) => Conversation,
): Conversation[] {
  return list.map((c) => (c.id === id ? fn(c) : c));
}

function mapMessage(c: Conversation, messageId: string, fn: (m: ChatMessage) => ChatMessage) {
  return { ...c, messages: c.messages.map((m) => (m.id === messageId ? fn(m) : m)) };
}

export interface TurnIds {
  userMessageId: string;
  assistantMessageId: string;
}

/** Appends the user message and an empty streaming assistant message. */
export function addTurn(
  list: Conversation[],
  conversationId: string,
  text: string,
  ids: TurnIds,
  nowMs: number,
): Conversation[] {
  return mapConversation(list, conversationId, (c) => ({
    ...c,
    title: c.messages.length === 0 ? titleFrom(text) : c.title,
    updatedAtMs: nowMs,
    messages: [
      ...c.messages,
      msg(ids.userMessageId, 'user', text, 'done', nowMs),
      msg(ids.assistantMessageId, 'assistant', '', 'streaming', nowMs),
    ],
  }));
}

function msg(
  id: string,
  role: ChatMessage['role'],
  content: string,
  status: MessageStatus,
  nowMs: number,
): ChatMessage {
  return { id, role, content, status, errorText: null, createdAtMs: nowMs };
}

export function setRemoteId(list: Conversation[], id: string, remoteId: string): Conversation[] {
  return mapConversation(list, id, (c) => ({ ...c, remoteId }));
}

export function appendDelta(
  list: Conversation[],
  conversationId: string,
  messageId: string,
  text: string,
): Conversation[] {
  return mapConversation(list, conversationId, (c) =>
    mapMessage(c, messageId, (m) => ({ ...m, content: m.content + text })),
  );
}

/** Ends the assistant message. `errorText` is set only when status is `error`. */
export function finishAssistant(
  list: Conversation[],
  conversationId: string,
  messageId: string,
  status: Exclude<MessageStatus, 'streaming'>,
  errorText: string | null,
  nowMs: number,
): Conversation[] {
  return mapConversation(list, conversationId, (c) => ({
    ...mapMessage(c, messageId, (m) => ({ ...m, status, errorText })),
    updatedAtMs: nowMs,
  }));
}

export function rebindAgent(list: Conversation[], id: string, agentId: string): Conversation[] {
  return mapConversation(list, id, (c) => ({ ...c, agentId }));
}

export function removeConversation(list: Conversation[], id: string): Conversation[] {
  return list.filter((c) => c.id !== id);
}

export function isStreaming(c: Conversation | undefined): boolean {
  return c?.messages.some((m) => m.status === 'streaming') ?? false;
}

/** Newest activity first. Does not mutate the input. */
export function sortedByRecent(list: Conversation[]): Conversation[] {
  return [...list].sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

/**
 * A `streaming` message found in storage belongs to a page that was closed
 * mid-reply; nothing is producing it any more, so mark it `stopped`.
 */
export function normalizeLoaded(list: Conversation[]): Conversation[] {
  return list.map((c) => ({
    ...c,
    messages: c.messages.map((m) =>
      m.status === 'streaming' ? { ...m, status: 'stopped' as const } : m,
    ),
  }));
}
