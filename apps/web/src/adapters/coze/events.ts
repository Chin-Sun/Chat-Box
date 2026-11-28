/**
 * Responsibility: map one Coze SSE frame to a neutral outcome.
 * Not responsible: transport, parsing SSE lines, UI.
 * Key exports: FrameOutcome, interpretFrame.
 * Why: this is the only place that knows Coze event names. Event names follow
 * RunEvent constants in coze-studio backend/domain/conversation/agentrun/entity/const.go.
 * Unknown events are ignored (fail-open) so new server events do not break chat.
 */
import type { AppError } from '../../contracts/chat';

export type FrameOutcome =
  | { kind: 'delta'; text: string }
  | { kind: 'completed' }
  | { kind: 'error'; error: AppError }
  | { kind: 'ignore' };

const IGNORE: FrameOutcome = { kind: 'ignore' };

function parseJson(data: string): Record<string, unknown> | null {
  try {
    const v: unknown = JSON.parse(data);
    return typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function backendError(message: string): FrameOutcome {
  return { kind: 'error', error: { code: 'backend', message } };
}

function failureText(body: Record<string, unknown> | null): string {
  const last = body?.last_error as { msg?: unknown } | undefined;
  if (typeof last?.msg === 'string' && last.msg !== '') return last.msg;
  if (typeof body?.msg === 'string' && body.msg !== '') return body.msg;
  return '智能体返回了错误';
}

export function interpretFrame(event: string, data: string): FrameOutcome {
  switch (event) {
    case 'conversation.message.delta': {
      const body = parseJson(data);
      if (body === null) {
        return { kind: 'error', error: { code: 'protocol', message: '无法解析流式消息' } };
      }
      // Only the final answer is shown; follow-ups, tool calls and verbose are skipped.
      if (body.role === 'assistant' && body.type === 'answer' && typeof body.content === 'string') {
        return { kind: 'delta', text: body.content };
      }
      return IGNORE;
    }
    case 'conversation.chat.completed':
      return { kind: 'completed' };
    case 'conversation.chat.failed':
    case 'conversation.error':
      return backendError(failureText(parseJson(data)));
    case 'conversation.chat.expired':
      return backendError('对话已过期，请重试');
    case 'conversation.chat.cancelled':
      return backendError('对话已被服务端取消');
    case 'conversation.chat.required_action':
      return {
        kind: 'error',
        error: { code: 'protocol', message: '该智能体需要客户端提交工具结果，当前界面暂不支持' },
      };
    default:
      return IGNORE;
  }
}
