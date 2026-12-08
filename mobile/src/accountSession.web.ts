import { apiOrigin, catalog } from './catalog';
import { createSessionService } from './sessionService';

const SESSION_KEY = 'jejak_session_v1';

export const accountSession = createSessionService(catalog, {
  read: async () => typeof window === 'undefined' ? null : window.sessionStorage.getItem(SESSION_KEY),
  write: async (value) => {
    window.sessionStorage.setItem(SESSION_KEY, value);
  },
  clear: async () => {
    window.sessionStorage.removeItem(SESSION_KEY);
  },
}, apiOrigin);
