/**
 * Responsibility: render messages and keep the view pinned to the newest text.
 * Not responsible: sending or state changes.
 * Why: auto-scroll only follows when the reader is already near the bottom, so
 * scrolling up to re-read a long answer is never yanked away mid-stream.
 */
import { useEffect, useRef } from 'react';
import type { ChatMessage } from '../../contracts/chat';
import { Markdown } from '../design-system/Markdown';

const FOLLOW_THRESHOLD_PX = 80;

function Bubble({ m }: { m: ChatMessage }) {
  if (m.role === 'user') {
    return (
      <div className="msg msg--user" data-testid="message-user">
        <div className="msg__bubble">{m.content}</div>
      </div>
    );
  }
  const waiting = m.status === 'streaming' && m.content === '';
  return (
    <div className="msg msg--assistant" data-testid="message-assistant">
      <div className="msg__bubble">
        {waiting ? (
          <span className="typing" aria-label="正在思考" />
        ) : (
          <Markdown text={m.content} />
        )}
        {m.status === 'stopped' && <p className="msg__note">已停止生成</p>}
        {m.status === 'error' && (
          <p className="msg__error" role="alert" data-testid="message-error">
            {m.errorText ?? '出错了'}
          </p>
        )}
      </div>
    </div>
  );
}

export function MessageList({ messages }: { messages: ChatMessage[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const last = messages[messages.length - 1];

  useEffect(() => {
    const el = ref.current;
    if (el !== null && pinned.current) el.scrollTop = el.scrollHeight;
  }, [messages.length, last?.content]);

  const onScroll = () => {
    const el = ref.current;
    if (el === null) return;
    pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < FOLLOW_THRESHOLD_PX;
  };

  return (
    <div className="messages" ref={ref} onScroll={onScroll} data-testid="message-list">
      <div className="messages__inner">
        {messages.map((m) => (
          <Bubble key={m.id} m={m} />
        ))}
      </div>
    </div>
  );
}
