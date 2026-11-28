/**
 * Responsibility: AgentGateway over the Coze OpenAPI (create conversation, v3 chat SSE).
 * Not responsible: credentials (injected by the server-side proxy), UI, persistence.
 * Key exports: createCozeGateway, CozeGatewayOptions.
 * Why: this adapter is the only code that builds Coze URLs/bodies. Credentials
 * never enter the browser: `baseUrl` points at a same-origin proxy that adds
 * the Authorization header. Failures become Result values, never thrown errors.
 */
import { fail, ok, type AppError, type Result } from '../../contracts/chat';
import type { AgentGateway } from '../../ports';
import { interpretFrame } from './events';
import { createSseParser } from './sse';

export interface CozeGatewayOptions {
  baseUrl: string;
  /** Stable per-browser id; Coze uses it to isolate end-user data. */
  userId: string;
  fetchFn?: typeof fetch;
}

const isAbort = (e: unknown) => e instanceof DOMException && e.name === 'AbortError';

function trimSlash(url: string): string {
  return url.endsWith('/') ? url.slice(0, -1) : url;
}

function httpError(status: number): AppError {
  if (status === 401 || status === 403) {
    return { code: 'auth', message: `鉴权失败（HTTP ${status}），请检查服务端的 Coze 访问令牌` };
  }
  return { code: 'backend', message: `后端返回 HTTP ${status}` };
}

async function readEnvelope(response: Response): Promise<Result<Record<string, unknown>>> {
  if (!response.ok) return { ok: false, error: httpError(response.status) };
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    return fail('protocol', '后端返回的不是有效的 JSON');
  }
  if (typeof body !== 'object' || body === null) return fail('protocol', '后端返回格式异常');
  const env = body as Record<string, unknown>;
  if (typeof env.code === 'number' && env.code !== 0) {
    return fail('backend', typeof env.msg === 'string' && env.msg ? env.msg : `错误码 ${env.code}`);
  }
  return ok(env);
}

export function createCozeGateway(options: CozeGatewayOptions): AgentGateway {
  const base = trimSlash(options.baseUrl);
  const doFetch = options.fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const headers = { 'Content-Type': 'application/json' };

  const send = async (
    url: string,
    body: unknown,
    signal: AbortSignal,
  ): Promise<Result<Response>> => {
    try {
      const res = await doFetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal,
      });
      return ok(res);
    } catch (e) {
      if (isAbort(e)) return fail('aborted', '已取消');
      return fail('network', '无法连接后端，请检查网络或代理配置');
    }
  };

  return {
    async createRemoteConversation(signal) {
      const sent = await send(`${base}/v1/conversation/create`, {}, signal);
      if (!sent.ok) return sent;
      const env = await readEnvelope(sent.value);
      if (!env.ok) return env;
      const id = (env.value.data as { id?: unknown } | undefined)?.id;
      if (typeof id !== 'string' || id === '') return fail('protocol', '创建会话的响应缺少 id');
      return ok(id);
    },

    async streamReply(request, onEvent, signal) {
      const url = `${base}/v3/chat?conversation_id=${encodeURIComponent(request.remoteConversationId)}`;
      const sent = await send(
        url,
        {
          bot_id: request.agent.botId,
          user_id: options.userId,
          stream: true,
          additional_messages: [{ role: 'user', content: request.userText, content_type: 'text' }],
        },
        signal,
      );
      if (!sent.ok) return sent;
      const res = sent.value;
      if (!res.ok) return { ok: false, error: httpError(res.status) };
      if (res.body === null) return fail('protocol', '后端没有返回数据流');

      let completed = false;
      let failure: AppError | null = null;
      const parser = createSseParser((frame) => {
        if (failure !== null) return;
        const outcome = interpretFrame(frame.event, frame.data);
        if (outcome.kind === 'delta') onEvent({ type: 'delta', text: outcome.text });
        else if (outcome.kind === 'completed') {
          completed = true;
          onEvent({ type: 'completed' });
        } else if (outcome.kind === 'error') failure = outcome.error;
      });

      try {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          parser.push(decoder.decode(value, { stream: true }));
          if (failure !== null) {
            await reader.cancel();
            break;
          }
        }
        parser.end();
      } catch (e) {
        if (isAbort(e)) return fail('aborted', '已取消');
        return fail('network', '数据流中断，请重试');
      }

      if (failure !== null) return { ok: false, error: failure };
      if (!completed) return fail('protocol', '数据流在完成前结束，回复可能不完整');
      return ok(undefined);
    },
  };
}
