/**
 * Responsibility: pure data shapes shared by every layer (agents, conversations,
 * messages, stream events, errors, Result).
 * Not responsible: any I/O, React, or backend wire formats (see adapters/coze).
 * Key exports: Result, AppError, AgentProfile, Conversation, ChatMessage, StreamEvent.
 * Why: errors cross module boundaries as values (Result), never as exceptions,
 * so every failure is visible to the consumer and testable.
 */

export type ErrorCode =
  | 'config' // missing or invalid configuration (fail-closed, no guessed defaults)
  | 'auth' // backend rejected credentials
  | 'network' // request could not reach the backend
  | 'backend' // backend answered with an error
  | 'protocol' // backend answer did not match the expected wire format
  | 'storage' // local persistence unreadable or unwritable
  | 'aborted'; // the user cancelled the request

export interface AppError {
  code: ErrorCode;
  message: string;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: AppError };

export const ok = <T>(value: T): Result<T> => ({ ok: true, value });
export const fail = <T = never>(code: ErrorCode, message: string): Result<T> => ({
  ok: false,
  error: { code, message },
});

/** One selectable backend agent. `botId` is the Coze bot id. */
export interface AgentProfile {
  id: string;
  name: string;
  description: string;
  botId: string;
}

export type MessageRole = 'user' | 'assistant';
/** `stopped`: user cancelled, or the page was closed while streaming. */
export type MessageStatus = 'streaming' | 'done' | 'stopped' | 'error';

export interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
  status: MessageStatus;
  errorText: string | null;
  createdAtMs: number;
}

export interface Conversation {
  id: string;
  agentId: string;
  title: string;
  /** Backend conversation id; null until the first message is sent. */
  remoteId: string | null;
  messages: ChatMessage[];
  createdAtMs: number;
  updatedAtMs: number;
}

export type StreamEvent = { type: 'delta'; text: string } | { type: 'completed' };
