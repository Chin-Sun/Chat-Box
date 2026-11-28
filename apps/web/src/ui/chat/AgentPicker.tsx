/**
 * Responsibility: choose which agent a new conversation talks to.
 * Not responsible: loading agents or rebinding state (parent passes callbacks).
 * Why: the choice is locked once a conversation has messages, so the backend
 * context and the visible agent can never disagree.
 */
import type { AgentProfile } from '../../contracts/chat';

export interface AgentPickerProps {
  agents: AgentProfile[];
  selectedId: string | null;
  locked: boolean;
  onPick(agentId: string): void;
}

export function AgentPicker({ agents, selectedId, locked, onPick }: AgentPickerProps) {
  const current = agents.find((a) => a.id === selectedId);
  return (
    <label className="agent-picker">
      <span className="agent-picker__label">智能体</span>
      <select
        data-testid="agent-picker"
        value={selectedId ?? ''}
        disabled={locked || agents.length < 2}
        title={locked ? '对话开始后不能更换智能体，请新建对话' : current?.description}
        onChange={(e) => onPick(e.target.value)}
      >
        {agents.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </select>
    </label>
  );
}
