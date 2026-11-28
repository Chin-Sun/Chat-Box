/**
 * Responsibility: the command/state surface the page consumes (view model).
 * Not responsible: how it is implemented (see app/useChatController).
 * Key exports: ChatController.
 * Why: lives in contracts so pages depend on a type, never on app internals.
 * Every user action is a command here; pages hold no business rules.
 */
import type { AgentProfile, AppError, Conversation } from './chat';

export interface ChatController {
  ready: boolean;
  agents: AgentProfile[];
  agentsError: AppError | null;
  notice: AppError | null;
  conversations: Conversation[];
  active: Conversation | null;
  activeAgent: AgentProfile | null;
  /** Agent shown in the picker: the active chat's, else the draft choice, else the first. */
  selectedAgentId: string | null;
  streaming: boolean;
  send(text: string): void;
  stop(): void;
  newChat(): void;
  select(id: string): void;
  remove(id: string): void;
  pickAgent(agentId: string): void;
}
