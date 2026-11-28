/**
 * Responsibility: text input; Enter sends, Shift+Enter breaks the line, and the
 * send button turns into stop while a reply streams.
 * Not responsible: what sending does.
 * Why: Enter during IME composition (Chinese/Japanese input) confirms the
 * candidate and must not send, so `isComposing` is checked.
 */
import { useRef, useState, type KeyboardEvent } from 'react';
import { Button } from '../design-system/Button';
import { SendIcon, StopIcon } from '../design-system/icons';

const MAX_HEIGHT_PX = 200;

export interface ComposerProps {
  streaming: boolean;
  disabled: boolean;
  onSend(text: string): void;
  onStop(): void;
}

export function Composer({ streaming, disabled, onSend, onStop }: ComposerProps) {
  const [text, setText] = useState('');
  const area = useRef<HTMLTextAreaElement>(null);
  const canSend = !disabled && !streaming && text.trim() !== '';

  const submit = () => {
    if (!canSend) return;
    onSend(text);
    setText('');
    if (area.current) area.current.style.height = 'auto';
  };

  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      submit();
    }
  };

  return (
    <div className="composer">
      <textarea
        ref={area}
        data-testid="composer-input"
        rows={1}
        value={text}
        disabled={disabled}
        placeholder={disabled ? '无法发送：请先完成配置' : '输入消息，Enter 发送'}
        onKeyDown={onKeyDown}
        onChange={(e) => {
          setText(e.target.value);
          e.target.style.height = 'auto';
          e.target.style.height = `${Math.min(e.target.scrollHeight, MAX_HEIGHT_PX)}px`;
        }}
      />
      {streaming ? (
        <Button variant="danger" icon aria-label="停止生成" data-testid="stop" onClick={onStop}>
          <StopIcon />
        </Button>
      ) : (
        <Button
          variant="primary"
          icon
          aria-label="发送"
          data-testid="send"
          disabled={!canSend}
          onClick={submit}
        >
          <SendIcon />
        </Button>
      )}
    </div>
  );
}
