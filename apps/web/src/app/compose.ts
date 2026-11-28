/**
 * Responsibility: composition root. The only file that picks concrete
 * implementations (Coze gateway, JSON catalog, localStorage) and builds Services.
 * Not responsible: any business rule or UI.
 * Key exports: createServices.
 * Why: everything else depends on ports, so tests and other backends swap in here only.
 */
import { createJsonCatalog } from '../adapters/coze/catalog';
import { createCozeGateway } from '../adapters/coze/gateway';
import { createLocalStore, loadOrCreateUserId } from '../adapters/storage/localStore';
import type { Services } from '../ports';

/** crypto.randomUUID needs a secure context; LAN http access falls back to random hex. */
export function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(16)}-${Math.random().toString(16).slice(2, 10)}`;
}

export function createServices(env: { apiBaseUrl: string; agentsUrl: string }): Services {
  return {
    gateway: createCozeGateway({
      baseUrl: env.apiBaseUrl,
      userId: loadOrCreateUserId(window.localStorage, newId),
    }),
    catalog: createJsonCatalog(env.agentsUrl),
    store: createLocalStore(window.localStorage),
    nowMs: () => Date.now(),
    newId,
  };
}
