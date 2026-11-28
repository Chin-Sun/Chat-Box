/**
 * Responsibility: AgentCatalog that reads the agent list from a JSON file served
 * next to the app (default `/agents.json`), so agents change without a rebuild.
 * Not responsible: talking to Coze, caching.
 * Key exports: createJsonCatalog, parseAgents.
 * Why: fail-closed. A missing file, bad JSON, or non-numeric bot id returns a
 * `config` error that names the problem; we never fall back to a guessed bot.
 */
import { fail, ok, type AgentProfile, type Result } from '../../contracts/chat';
import type { AgentCatalog } from '../../ports';

const BOT_ID_PATTERN = /^\d+$/; // Coze bot ids are numeric strings

export function parseAgents(raw: unknown): Result<AgentProfile[]> {
  const list = (raw as { agents?: unknown } | null)?.agents;
  if (!Array.isArray(list) || list.length === 0) {
    return fail('config', 'agents.json 中没有智能体，请在 "agents" 数组里至少配置一个');
  }
  const seen = new Set<string>();
  const agents: AgentProfile[] = [];
  for (const [i, item] of list.entries()) {
    const a = item as Record<string, unknown> | null;
    const name = typeof a?.name === 'string' ? a.name.trim() : '';
    const botId = typeof a?.botId === 'string' ? a.botId.trim() : '';
    if (name === '') return fail('config', `agents.json 第 ${i + 1} 项缺少 name`);
    if (!BOT_ID_PATTERN.test(botId)) {
      return fail('config', `智能体「${name}」的 botId 必须是数字字符串，请填入 Coze 中的 Bot ID`);
    }
    if (seen.has(botId)) return fail('config', `智能体「${name}」的 botId 重复`);
    seen.add(botId);
    const description = typeof a?.description === 'string' ? a.description : '';
    agents.push({ id: botId, name, description, botId });
  }
  return ok(agents);
}

export function createJsonCatalog(url: string, fetchFn?: typeof fetch): AgentCatalog {
  const doFetch = fetchFn ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  return {
    async list(signal) {
      try {
        const res = await doFetch(url, { signal });
        if (!res.ok) return fail('config', `读取 ${url} 失败（HTTP ${res.status}）`);
        return parseAgents(await res.json());
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return fail('aborted', '已取消');
        return fail('config', `${url} 不存在或不是有效的 JSON`);
      }
    },
  };
}
