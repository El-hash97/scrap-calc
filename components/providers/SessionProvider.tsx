// components/providers/SessionProvider.tsx
'use client';

import { createContext, useContext, useEffect, useState, useCallback, ReactNode } from 'react';
import { checkSession, logout } from '@/lib/services/session';
import { seedIfNeeded } from '@/lib/services/users';
import type { Session } from '@/lib/types';

interface SessionCtx {
  session: Session | null;
  loading: boolean;
  refresh: () => void;
  signOut: () => void;
}

const Ctx = createContext<SessionCtx>({ session: null, loading: true, refresh: () => {}, signOut: () => {} });

export function useSession() { return useContext(Ctx); }

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(() => {
    setSession(checkSession());
  }, []);

  const signOut = useCallback(() => {
    logout();
    setSession(null);
  }, []);

  useEffect(() => {
    seedIfNeeded()
      .then(() => {
        setSession(checkSession());
      })
      .catch(console.error)
      .finally(() => {
        setLoading(false);
      });

    const interval = setInterval(() => setSession(checkSession()), 60_000);
    const onVisible = () => { if (document.visibilityState === 'visible') setSession(checkSession()); };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return <Ctx.Provider value={{ session, loading, refresh, signOut }}>{children}</Ctx.Provider>;
}
