/**
 * Responsibility: conversation list with new / select / delete.
 * Not responsible: ordering or persistence (receives a sorted list).
 */
import type { AgentProfile, Conversation } from '../../contracts/chat';
import { Button } from '../design-system/Button';
import { PlusIcon, TrashIcon } from '../design-system/icons';

export interface SidebarProps {
  conversations: Conversation[];
  agents: AgentProfile[];
  activeId: string | null;
  open: boolean;
  onNew(): void;
  onSelect(id: string): void;
  onRemove(id: string): void;
}

export function Sidebar(p: SidebarProps) {
  const agentName = (id: string) => p.agents.find((a) => a.id === id)?.name ?? '未知智能体';
  return (
    <aside className={`sidebar ${p.open ? 'sidebar--open' : ''}`} data-testid="sidebar">
      <Button variant="primary" className="sidebar__new" onClick={p.onNew} data-testid="new-chat">
        <PlusIcon /> 新对话
      </Button>
      <nav className="sidebar__list" aria-label="历史对话">
        {p.conversations.length === 0 && <p className="sidebar__empty">还没有对话</p>}
        {p.conversations.map((c) => (
          <div
            key={c.id}
            className={`conv ${c.id === p.activeId ? 'conv--active' : ''}`}
            data-testid="conversation-item"
          >
            <button type="button" className="conv__main" onClick={() => p.onSelect(c.id)}>
              <span className="conv__title">{c.title}</span>
              <span className="conv__meta">{agentName(c.agentId)}</span>
            </button>
            <Button
              icon
              className="conv__delete"
              aria-label={`删除对话 ${c.title}`}
              data-testid="delete-conversation"
              onClick={() => p.onRemove(c.id)}
            >
              <TrashIcon />
            </Button>
          </div>
        ))}
      </nav>
    </aside>
  );
}
