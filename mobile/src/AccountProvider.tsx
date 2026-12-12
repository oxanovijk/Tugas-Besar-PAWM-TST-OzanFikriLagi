import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type PropsWithChildren } from 'react';
import { AppState, Platform } from 'react-native';

import { accountSession } from './accountSession';
import { ApiError, type Destination, type Registration } from './ApiService';
import { catalog } from './catalog';
import { expiredSession, type AccountSession } from './sessionService';
import { useResource } from './useResource';

type Session = AccountSession | { status: 'checking' } | { status: 'restoreError' };
const GUEST_KEY = 'jejak_guest_v1';

function readGuestAccess() {
  try {
    return Platform.OS === 'web' && typeof window !== 'undefined' && window.sessionStorage.getItem(GUEST_KEY) === 'yes';
  } catch {
    return false;
  }
}

function useBookmarks(token: string | undefined, onExpired: (token: string) => void) {
  const load = useCallback((signal: AbortSignal) => token ? catalog.listFavorites(token, signal) : Promise.resolve([]), [token]);
  const { state, retry } = useResource(token ? load : null);
  const [updated, setUpdated] = useState<{ token: string; items: Destination[] }>();
  const requests = useRef(new Set<string>());
  const [pending, setPending] = useState<ReadonlySet<string>>(new Set());
  const currentToken = useRef(token);
  useLayoutEffect(() => {
    currentToken.current = token;
    setUpdated(undefined);
  }, [token]);

  useEffect(() => {
    if (token && state.status === 'error' && state.error instanceof ApiError && state.error.status === 401) {
      onExpired(token);
    }
  }, [token, state, onExpired]);

  const items = state.status === 'ready' ? (updated && updated.token === token ? updated.items : state.data) : [];

  async function setSaved(item: Destination, saved: boolean) {
    if (!token || state.status !== 'ready' || currentToken.current !== token) return;
    const key = token + ':' + item.id;
    if (requests.current.has(key)) return;
    requests.current.add(key);
    setPending(new Set(requests.current));
    try {
      await catalog.setFavorite(token, item.id, saved);
      if (currentToken.current !== token) return;
      setUpdated((previous) => {
        const next = (previous?.token === token ? previous.items : state.data).filter(({ id }) => id !== item.id);
        if (saved) next.push(item);
        next.sort((first, second) => first.name.localeCompare(second.name, 'id'));
        return { token, items: next };
      });
    } catch (error) {
      if (currentToken.current !== token) return;
      if (error instanceof ApiError && error.status === 401) onExpired(token);
      else throw error;
    } finally {
      requests.current.delete(key);
      setPending(new Set(requests.current));
    }
  }

  return {
    status: state.status,
    items,
    isPending: (id: string) => pending.has(token + ':' + id),
    setSaved,
    retry,
  };
}

type AccountContextValue = {
  session: Session;
  canBrowse: boolean;
  authPending: boolean;
  continueAsGuest: () => void;
  retrySession: () => void;
  signIn: (email: string, password: string) => Promise<void>;
  register: (input: Registration) => Promise<void>;
  signOut: () => Promise<void>;
  bookmarks: ReturnType<typeof useBookmarks>;
};

const AccountContext = createContext<AccountContextValue | null>(null);

export function AccountProvider({ children }: PropsWithChildren) {
  const [session, setSession] = useState<Session>({ status: 'checking' });
  const [entered, setEntered] = useState(readGuestAccess);
  const [restoreAttempt, setRestoreAttempt] = useState(0);
  const [authPending, setAuthPending] = useState(false);
  const authLock = useRef(false);
  const token = session.status === 'signedIn' ? session.session.token : undefined;

  useEffect(() => {
    let active = true;
    void accountSession.restore().then(
      (result) => {
        if (!active) return;
        setSession(result);
        if (result.status === 'signedIn') setEntered(true);
      },
      () => { if (active) setSession({ status: 'restoreError' }); },
    );
    return () => { active = false; };
  }, [restoreAttempt]);

  const expire = useCallback((expiredToken: string) => {
    setSession((current) => current.status === 'signedIn' && current.session.token === expiredToken ? expiredSession : current);
  }, []);

  useEffect(() => {
    if (session.status !== 'signedIn') return;
    const { token: activeToken, expiresAt } = session.session;
    const check = () => { if (Date.now() >= expiresAt) expire(activeToken); };
    const timer = setTimeout(check, Math.max(0, expiresAt - Date.now()));
    const subscription = AppState.addEventListener('change', (state) => { if (state === 'active') check(); });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [session, expire]);

  const bookmarks = useBookmarks(token, expire);

  async function run(action: () => Promise<AccountSession>) {
    if (authLock.current || session.status === 'checking') return;
    authLock.current = true;
    setAuthPending(true);
    try {
      const next = await action();
      setSession(next);
      if (next.status === 'signedIn') setEntered(true);
    } finally {
      authLock.current = false;
      setAuthPending(false);
    }
  }

  function continueAsGuest() {
    setEntered(true);
    if (Platform.OS === 'web') {
      try {
        window.sessionStorage.setItem(GUEST_KEY, 'yes');
      } catch {
        // Guest browsing still works without browser storage.
      }
    }
  }

  const value: AccountContextValue = {
    session,
    canBrowse: entered || session.status === 'signedIn',
    authPending,
    continueAsGuest,
    retrySession: () => {
      if (session.status !== 'restoreError' || authLock.current) return;
      setSession({ status: 'checking' });
      setRestoreAttempt((attempt) => attempt + 1);
    },
    signIn: (email, password) => run(() => accountSession.signIn(email, password)),
    register: (input) => run(() => accountSession.register(input)),
    signOut: () => session.status === 'signedIn' ? run(() => accountSession.signOut(session.session)) : Promise.resolve(),
    bookmarks,
  };

  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}

export function useAccount() {
  const account = useContext(AccountContext);
  if (!account) throw new Error('AccountProvider belum terpasang.');
  return account;
}
