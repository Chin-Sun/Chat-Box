/** Test doubles for the ports. Record calls so tests assert consumer-visible behavior. */
import {
  fail,
  ok,
  type AgentProfile,
  type Conversation,
  type Result,
  type StreamEvent,
} from '../src/contracts/chat';
import type {
  AgentGateway,
  AgentCatalog,
  ConversationStore,
  Services,
  StreamRequest,
} from '../src/ports';

export const AGENT_A: AgentProfile = { id: '1', name: 'Alpha', description: 'first', botId: '1' };
export const AGENT_B: AgentProfile = { id: '2', name: 'Beta', description: 'second', botId: '2' };

export interface FakeGateway extends AgentGateway {
  requests: StreamRequest[];
  created: number;
  /** Script for the next streamReply call. */
  script: (onEvent: (e: StreamEvent) => void, signal: AbortSignal) => Promise<Result<void>>;
}

export function makeGateway(): FakeGateway {
  const gw: FakeGateway = {
    requests: [],
    created: 0,
    script: async (onEvent) => {
      onEvent({ type: 'delta', text: 'Hello ' });
      onEvent({ type: 'delta', text: '**world**' });
      onEvent({ type: 'completed' });
      return ok(undefined);
    },
    async createRemoteConversation() {
      gw.created += 1;
      return ok(`remote-${gw.created}`);
    },
    streamReply(request, onEvent, signal) {
      gw.requests.push(request);
      return gw.script(onEvent, signal);
    },
  };
  return gw;
}

export function makeStore(
  initial: Conversation[] = [],
): ConversationStore & { saved: Conversation[][] } {
  const saved: Conversation[][] = [];
  return {
    saved,
    load: () => ok(initial),
    save(c) {
      saved.push(c);
      return ok(undefined);
    },
  };
}

export function makeServices(over: Partial<Services> = {}): Services & { gateway: FakeGateway } {
  let n = 0;
  const catalog: AgentCatalog = { list: async () => ok([AGENT_A, AGENT_B]) };
  return {
    gateway: makeGateway(),
    catalog,
    store: makeStore(),
    nowMs: () => 1_000,
    newId: () => `id-${++n}`,
    ...over,
  } as Services & { gateway: FakeGateway };
}

export const failing = (code: 'network' | 'backend' | 'aborted', message: string) =>
  fail<void>(code, message);
