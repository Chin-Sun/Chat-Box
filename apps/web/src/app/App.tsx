/** Responsibility: bind injected Services to the controller and render the page. */
import { ChatPage } from '../pages/ChatPage';
import type { Services } from '../ports';
import { useChatController } from './useChatController';

export function App({ services }: { services: Services }) {
  const chat = useChatController(services);
  return <ChatPage chat={chat} />;
}
