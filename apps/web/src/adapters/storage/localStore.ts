/**
 * Responsibility: ConversationStore backed by localStorage, plus a stable
 * per-browser user id.
 * Not responsible: conversation rules (domain) or when to save (controller).
 * Key exports: createLocalStore, loadOrCreateUserId, STORAGE_KEY.
 * Why: the key carries a version suffix; unreadable data is reported as a
 * `storage` error and left untouched, so a bad value is never silently erased.
 */
import { fail, ok, type Conversation } from '../../contracts/chat';
import type { ConversationStore } from '../../ports';

export const STORAGE_KEY = 'agent-chat.conversations.v1';
export const CORRUPT_BACKUP_KEY = `${STORAGE_KEY}.corrupt`;
const USER_ID_KEY = 'agent-chat.user-id.v1';

function isConversation(v: unknown): v is Conversation {
  const c = v as Partial<Conversation> | null;
  return (
    typeof c === 'object' &&
    c !== null &&
    typeof c.id === 'string' &&
    typeof c.agentId === 'string' &&
    typeof c.title === 'string' &&
    typeof c.updatedAtMs === 'number' &&
    Array.isArray(c.messages) &&
    c.messages.every((m) => typeof m?.id === 'string' && typeof m?.content === 'string')
  );
}

export function createLocalStore(storage: Storage): ConversationStore {
  return {
    load() {
      let raw: string | null;
      try {
        raw = storage.getItem(STORAGE_KEY);
      } catch {
        return fail('storage', '无法读取本地历史记录');
      }
      if (raw === null) return ok([]);
      try {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.every(isConversation)) return ok(parsed);
      } catch {
        // fall through to the shared error below
      }
      try {
        storage.setItem(CORRUPT_BACKUP_KEY, raw); // keep the raw text for manual recovery
      } catch {
        // backup is best effort; the load error below is still reported
      }
      return fail('storage', `本地历史记录已损坏，已跳过加载，原内容备份在 ${CORRUPT_BACKUP_KEY}`);
    },
    save(conversations) {
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(conversations));
        return ok(undefined);
      } catch {
        return fail('storage', '无法保存历史记录，浏览器存储可能已满或被禁用');
      }
    },
  };
}

/** Returns a persisted random id; falls back to an in-memory one if storage is blocked. */
export function loadOrCreateUserId(storage: Storage, newId: () => string): string {
  try {
    const existing = storage.getItem(USER_ID_KEY);
    if (existing) return existing;
    const created = `web-${newId()}`;
    storage.setItem(USER_ID_KEY, created);
    return created;
  } catch {
    return `web-${newId()}`;
  }
}
