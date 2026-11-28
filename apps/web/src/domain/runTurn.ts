/**
 * Responsibility: one chat turn: make sure a backend conversation exists,
 * stream the reply, and report each step as a state update.
 * Not responsible: React state, persistence, id generation of the turn.
 * Key exports: runTurn.
 * Why: the turn logic lives here, not in a component, so it is tested with a
 * fake gateway and cannot leak UI concerns into the backend protocol.
 */
import type { AgentProfile, Conversation } from '../contracts/chat';
import type { Services } from '../ports';
import { appendDelta, finishAssistant, setRemoteId } from './conversations';

export type Update = (fn: (list: Conversation[]) => Conversation[]) => void;

export interface TurnInput {
  conversationId: string;
  assistantMessageId: string;
  remoteId: string | null;
  agent: AgentProfile;
  userText: string;
}

/** Never rejects; every outcome ends with the assistant message left non-streaming. */
export async function runTurn(
  services: Services,
  input: TurnInput,
  update: Update,
  signal: AbortSignal,
): Promise<void> {
  const { conversationId: cid, assistantMessageId: mid } = input;
  const finish = (status: 'done' | 'stopped' | 'error', text: string | null) =>
    update((l) => finishAssistant(l, cid, mid, status, text, services.nowMs()));

  let remoteId = input.remoteId;
  if (remoteId === null) {
    const created = await services.gateway.createRemoteConversation(signal);
    if (!created.ok) {
      finish(created.error.code === 'aborted' ? 'stopped' : 'error', created.error.message);
      return;
    }
    remoteId = created.value;
    update((l) => setRemoteId(l, cid, created.value));
  }

  const streamed = await services.gateway.streamReply(
    { agent: input.agent, remoteConversationId: remoteId, userText: input.userText },
    (event) => {
      if (event.type === 'delta') update((l) => appendDelta(l, cid, mid, event.text));
    },
    signal,
  );

  if (streamed.ok) finish('done', null);
  else if (streamed.error.code === 'aborted') finish('stopped', null);
  else finish('error', streamed.error.message);
}
