import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from '../src/app/App';
import { SAVE_DEBOUNCE_MS } from '../src/app/useChatController';
import { fail, ok } from '../src/contracts/chat';
import { AGENT_A, AGENT_B, failing, makeServices, makeStore } from './fakes';

const t = (id: string) => screen.getByTestId(id);

async function sendMessage(text: string) {
  await userEvent.type(t('composer-input'), text);
  await userEvent.click(t('send'));
}

describe('chat app', () => {
  it('sends a message, streams the markdown reply, and saves history', async () => {
    const services = makeServices();
    render(<App services={services} />);
    await screen.findByTestId('welcome');
    await sendMessage('hello');

    await waitFor(() =>
      expect(within(t('message-assistant')).getByText('world').tagName).toBe('STRONG'),
    );
    expect(t('message-user')).toHaveTextContent('hello');
    expect(services.gateway.requests[0]).toMatchObject({
      userText: 'hello',
      remoteConversationId: 'remote-1',
    });
    expect(screen.getAllByTestId('conversation-item')).toHaveLength(1);

    const store = services.store as ReturnType<typeof makeStore>;
    await waitFor(() => expect(store.saved.at(-1)?.[0]?.messages).toHaveLength(2), {
      timeout: SAVE_DEBOUNCE_MS * 5,
    });
  });

  it('reuses the backend conversation on the second turn', async () => {
    const services = makeServices();
    render(<App services={services} />);
    await screen.findByTestId('welcome');
    await sendMessage('one');
    await waitFor(() => expect(screen.queryByTestId('stop')).toBeNull());
    await sendMessage('two');
    await waitFor(() => expect(services.gateway.requests).toHaveLength(2));
    expect(services.gateway.created).toBe(1);
    expect(services.gateway.requests[1]!.remoteConversationId).toBe('remote-1');
  });

  it('shows a backend error inside the assistant message', async () => {
    const services = makeServices();
    services.gateway.script = async () => failing('backend', 'quota exceeded');
    render(<App services={services} />);
    await screen.findByTestId('welcome');
    await sendMessage('x');
    expect(await screen.findByTestId('message-error')).toHaveTextContent('quota exceeded');
  });

  it('stop aborts the stream and marks the reply stopped', async () => {
    const services = makeServices();
    services.gateway.script = (onEvent, signal) =>
      new Promise((resolve) => {
        onEvent({ type: 'delta', text: 'partial' });
        signal.addEventListener('abort', () => resolve(fail('aborted', '已取消')));
      });
    render(<App services={services} />);
    await screen.findByTestId('welcome');
    await sendMessage('long');
    await userEvent.click(await screen.findByTestId('stop'));
    expect(await screen.findByText('已停止生成')).toBeInTheDocument();
    expect(t('message-assistant')).toHaveTextContent('partial');
    expect(screen.queryByTestId('message-error')).toBeNull();
  });

  it('switches agents on an empty chat and locks the picker after sending', async () => {
    const services = makeServices();
    render(<App services={services} />);
    await screen.findByTestId('welcome');
    await userEvent.selectOptions(t('agent-picker'), AGENT_B.id);
    await sendMessage('hi');
    await waitFor(() => expect(services.gateway.requests[0]?.agent.botId).toBe(AGENT_B.botId));
    expect(t('agent-picker')).toBeDisabled();
  });

  it('creates, switches and deletes conversations', async () => {
    const services = makeServices();
    render(<App services={services} />);
    await screen.findByTestId('welcome');
    await sendMessage('first');
    await waitFor(() => expect(screen.queryByTestId('stop')).toBeNull());
    await userEvent.click(t('new-chat'));
    expect(screen.getByTestId('welcome')).toBeInTheDocument();
    await sendMessage('second');
    await waitFor(() => expect(screen.getAllByTestId('conversation-item')).toHaveLength(2));
    await userEvent.click(screen.getAllByTestId('delete-conversation')[0]!);
    expect(screen.getAllByTestId('conversation-item')).toHaveLength(1);
  });

  it('restores history and stops orphaned streaming replies', async () => {
    const first = makeServices();
    first.gateway.script = () => new Promise(() => {}); // never finishes
    const view = render(<App services={first} />);
    await screen.findByTestId('welcome');
    await sendMessage('persist me');
    const store = first.store as ReturnType<typeof makeStore>;
    await waitFor(() => expect(store.saved.length).toBeGreaterThan(0), {
      timeout: SAVE_DEBOUNCE_MS * 5,
    });
    view.unmount();

    const second = makeServices({ store: makeStore(store.saved.at(-1)!) });
    render(<App services={second} />);
    expect(await screen.findByText('persist me', { selector: '.msg__bubble' })).toBeInTheDocument();
    expect(screen.getByText('已停止生成')).toBeInTheDocument();
  });

  it('shows a clear config error and blocks sending when agents are missing', async () => {
    const services = makeServices({
      catalog: { list: async () => fail('config', 'agents.json 中没有智能体') },
    });
    render(<App services={services} />);
    expect(await screen.findByTestId('config-error')).toHaveTextContent('agents.json 中没有智能体');
    expect(t('composer-input')).toBeDisabled();
  });

  it('does not overwrite unreadable history with an empty list', async () => {
    const store = makeStore();
    store.load = () => fail('storage', '本地历史记录已损坏');
    render(<App services={makeServices({ store })} />);
    expect(await screen.findByTestId('notice')).toHaveTextContent('已损坏');
    await act(async () => {
      await new Promise((r) => setTimeout(r, SAVE_DEBOUNCE_MS + 100));
    });
    expect(store.saved).toHaveLength(0); // nothing written while unreadable and empty
    await userEvent.type(t('composer-input'), 'again{Enter}');
    await waitFor(() => expect(store.saved.at(-1)?.[0]?.messages).toHaveLength(2), {
      timeout: SAVE_DEBOUNCE_MS * 5,
    });
  });

  it('Enter sends, Shift+Enter does not', async () => {
    const services = makeServices();
    render(<App services={services} />);
    await screen.findByTestId('welcome');
    await userEvent.type(t('composer-input'), 'a{Shift>}{Enter}{/Shift}b');
    expect(services.gateway.requests).toHaveLength(0);
    await userEvent.type(t('composer-input'), '{Enter}');
    await waitFor(() => expect(services.gateway.requests).toHaveLength(1));
    expect(services.gateway.requests[0]!.userText).toBe('a\nb');
    void ok;
    void AGENT_A;
  });
});
