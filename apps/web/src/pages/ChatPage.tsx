/**
 * Responsibility: thin page. Takes controller state, composes chat components,
 * forwards user actions to controller commands.
 * Not responsible: business rules, services, wire formats.
 */
import { useState } from 'react';
import type { ChatController } from '../contracts/controller';
import { AgentPicker } from '../ui/chat/AgentPicker';
import { Composer } from '../ui/chat/Composer';
import { EmptyState } from '../ui/chat/EmptyState';
import { MessageList } from '../ui/chat/MessageList';
import { Sidebar } from '../ui/chat/Sidebar';
import { Button } from '../ui/design-system/Button';
import { MenuIcon } from '../ui/design-system/icons';

export function ChatPage({ chat }: { chat: ChatController }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const messages = chat.active?.messages ?? [];
  const noAgents = chat.agents.length === 0;

  const close = () => setMenuOpen(false);

  return (
    <div className="shell">
      <Sidebar
        conversations={chat.conversations}
        agents={chat.agents}
        activeId={chat.active?.id ?? null}
        open={menuOpen}
        onNew={() => (chat.newChat(), close())}
        onSelect={(id) => (chat.select(id), close())}
        onRemove={chat.remove}
      />
      {menuOpen && <div className="scrim" onClick={close} aria-hidden="true" />}
      <main className="main">
        <header className="topbar">
          <Button
            icon
            className="topbar__menu"
            aria-label="打开对话列表"
            onClick={() => setMenuOpen(true)}
          >
            <MenuIcon />
          </Button>
          <AgentPicker
            agents={chat.agents}
            selectedId={chat.selectedAgentId}
            locked={messages.length > 0}
            onPick={chat.pickAgent}
          />
        </header>
        {chat.notice && (
          <div className="banner" role="status" data-testid="notice">
            {chat.notice.message}
          </div>
        )}
        {messages.length === 0 ? (
          <EmptyState
            agentName={chat.agents.find((a) => a.id === chat.selectedAgentId)?.name ?? null}
            error={chat.ready ? chat.agentsError : null}
          />
        ) : (
          <MessageList messages={messages} />
        )}
        <Composer
          streaming={chat.streaming}
          disabled={noAgents}
          onSend={chat.send}
          onStop={chat.stop}
        />
      </main>
    </div>
  );
}
