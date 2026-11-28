/**
 * Responsibility: the one place that wires services, domain functions and React
 * state into the commands the page calls (send, stop, newChat, select, remove, pickAgent).
 * Not responsible: rendering, Coze wire format, storage details.
 * Key exports: useChatController, SAVE_DEBOUNCE_MS.
 * Why: commands are the only way the UI changes state, so every action is
 * testable without rendering. In-flight requests are aborted on delete/unmount
 * so no stream keeps writing into state that no longer exists.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AgentProfile, AppError, Conversation } from '../contracts/chat';
import type { ChatController } from '../contracts/controller';
import {
  addTurn,
  isStreaming,
  newConversation,
  normalizeLoaded,
  rebindAgent,
  removeConversation,
  sortedByRecent,
} from '../domain/conversations';
import { runTurn } from '../domain/runTurn';
import type { Services } from '../ports';

export const SAVE_DEBOUNCE_MS = 400; // coalesces per-token updates into one write

export function useChatController(services: Services): ChatController {
  const [ready, setReady] = useState(false);
  const [agents, setAgents] = useState<AgentProfile[]>([]);
  const [agentsError, setAgentsError] = useState<AppError | null>(null);
  const [notice, setNotice] = useState<AppError | null>(null);
  const [list, setList] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draftAgentId, setDraftAgentId] = useState<string | null>(null);
  const aborts = useRef(new Map<string, AbortController>());
  const latest = useRef(list);
  latest.current = list;
  // True when stored history could not be read. Saving an empty list then would
  // replace data we failed to parse, so saves wait until the user creates content.
  const loadFailed = useRef(false);
  const mayPersist = (items: Conversation[]) => !(loadFailed.current && items.length === 0);

  // Load agents and saved history once.
  useEffect(() => {
    const ctrl = new AbortController();
    const loaded = services.store.load();
    if (loaded.ok) {
      const items = normalizeLoaded(loaded.value);
      setList(items);
      setActiveId(sortedByRecent(items)[0]?.id ?? null);
    } else {
      loadFailed.current = true;
      setNotice(loaded.error);
    }
    void services.catalog.list(ctrl.signal).then((res) => {
      if (ctrl.signal.aborted) return;
      if (res.ok) setAgents(res.value);
      else if (res.error.code !== 'aborted') setAgentsError(res.error);
      setReady(true);
    });
    const inFlight = aborts.current;
    return () => {
      ctrl.abort();
      inFlight.forEach((c) => c.abort());
    };
  }, [services]);

  // Debounced persistence; skipped until the initial load finished so an
  // unreadable history is never overwritten by an empty list.
  useEffect(() => {
    if (!ready || !mayPersist(list)) return;
    const timer = setTimeout(() => {
      const saved = services.store.save(list);
      setNotice(saved.ok ? null : saved.error);
    }, SAVE_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [list, ready, services]);

  useEffect(() => {
    const flush = () => {
      if (ready && mayPersist(latest.current)) services.store.save(latest.current);
    };
    window.addEventListener('pagehide', flush);
    return () => window.removeEventListener('pagehide', flush);
  }, [ready, services]);

  const active = useMemo(() => list.find((c) => c.id === activeId) ?? null, [list, activeId]);
  const activeAgent = useMemo(
    () => agents.find((a) => a.id === active?.agentId) ?? null,
    [agents, active],
  );
  const selectedAgentId = active?.agentId ?? draftAgentId ?? agents[0]?.id ?? null;

  const newChat = useCallback(() => {
    const first = agents[0];
    if (first === undefined) return;
    if (active !== null && active.messages.length === 0) return; // reuse the empty chat
    const created = newConversation(
      services.newId(),
      selectedAgentId ?? first.id,
      services.nowMs(),
    );
    setList((l) => [created, ...l]);
    setActiveId(created.id);
  }, [agents, active, selectedAgentId, services]);

  const send = useCallback(
    (raw: string) => {
      const text = raw.trim();
      if (text === '' || isStreaming(active ?? undefined)) return;
      const agent = activeAgent ?? agents.find((a) => a.id === selectedAgentId);
      if (agent === undefined) return;

      let target = active;
      let base = latest.current;
      if (target === null) {
        target = newConversation(services.newId(), agent.id, services.nowMs());
        base = [target, ...base];
        setActiveId(target.id);
      }
      const ids = { userMessageId: services.newId(), assistantMessageId: services.newId() };
      setList(addTurn(base, target.id, text, ids, services.nowMs()));

      const ctrl = new AbortController();
      aborts.current.set(target.id, ctrl);
      const conversationId = target.id;
      void runTurn(
        services,
        {
          conversationId,
          assistantMessageId: ids.assistantMessageId,
          remoteId: target.remoteId,
          agent: agents.find((a) => a.id === target.agentId) ?? agent,
          userText: text,
        },
        (fn) => setList(fn),
        ctrl.signal,
      ).finally(() => aborts.current.delete(conversationId));
    },
    [active, activeAgent, agents, selectedAgentId, services],
  );

  const stop = useCallback(() => {
    if (activeId !== null) aborts.current.get(activeId)?.abort();
  }, [activeId]);

  const remove = useCallback((id: string) => {
    aborts.current.get(id)?.abort();
    const rest = removeConversation(latest.current, id);
    setList(rest);
    setActiveId((cur) => (cur === id ? (sortedByRecent(rest)[0]?.id ?? null) : cur));
  }, []);

  const pickAgent = useCallback(
    (agentId: string) => {
      if (active === null) return setDraftAgentId(agentId); // choice for the next new chat
      // A conversation is bound to its agent once it has messages.
      if (active.messages.length > 0) return;
      setList((l) => rebindAgent(l, active.id, agentId));
    },
    [active],
  );

  return {
    ready,
    agents,
    agentsError,
    notice,
    conversations: useMemo(() => sortedByRecent(list), [list]),
    active,
    activeAgent,
    selectedAgentId,
    streaming: isStreaming(active ?? undefined),
    send,
    stop,
    newChat,
    select: setActiveId,
    remove,
    pickAgent,
  };
}
