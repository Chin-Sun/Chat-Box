/** Responsibility: browser entry. Reads env, builds services in the composition root, mounts React. */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { createServices } from './app/compose';
import './ui/design-system/tokens.css';
import './ui/design-system/base.css';
import './ui/chat/chat.css';
import './ui/design-system/responsive.css';

const services = createServices({
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? '/coze',
  agentsUrl: `${import.meta.env.BASE_URL}agents.json`,
});

const root = document.getElementById('root');
if (root === null) throw new Error('missing #root');
createRoot(root).render(
  <StrictMode>
    <App services={services} />
  </StrictMode>,
);
