/**
 * Responsibility: the three interfaces the domain and UI depend on.
 * Not responsible: any implementation (see adapters/*) or construction (see app/).
 * Key exports: AgentGateway, AgentCatalog, ConversationStore, Services.
 * Why: ports let tests inject fakes (failures, aborts) with no network or storage.
 */
import type { AgentProfile, Conversation, Result, StreamEvent } from '../contracts/chat';

export interface StreamRequest {
  agent: AgentProfile;
  remoteConversationId: string;
  userText: string;
}

/**
 * Talks to the backend agent service.
 * Failure semantics: both methods resolve (never reject) with a Result.
 * `streamReply` reports a user cancel as error code `aborted`.
 * Thread model: browser main thread; concurrent calls are independent.
 */
export interface AgentGateway {
  createRemoteConversation(signal: AbortSignal): Promise<Result<string>>;
  streamReply(
    request: StreamRequest,
    onEvent: (event: StreamEvent) => void,
    signal: AbortSignal,
  ): Promise<Result<void>>;
}

/** Source of selectable agents. Empty or invalid config is an error (`config`). */
export interface AgentCatalog {
  list(signal: AbortSignal): Promise<Result<AgentProfile[]>>;
}

/** Persists conversations on this device. Synchronous; failures returned as Result. */
export interface ConversationStore {
  load(): Result<Conversation[]>;
  save(conversations: Conversation[]): Result<void>;
}

export interface Services {
  gateway: AgentGateway;
  catalog: AgentCatalog;
  store: ConversationStore;
  nowMs: () => number;
  newId: () => string;
}
