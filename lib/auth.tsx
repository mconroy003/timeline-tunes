import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';

type AuthState = {
  session: Session | null;
  loading: boolean;
};

const AuthContext = createContext<AuthState | null>(null);

// Every device needs an auth.uid() before it can do anything RLS-gated —
// this is what "each device gets an identity without login friction" (§2)
// means in practice. GM-ness isn't a role: it's just whichever anonymous
// uid ends up as a session's gm_user_id.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ session: null, loading: true });

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      const { data: existing } = await supabase.auth.getSession();
      if (cancelled) return;

      if (existing.session) {
        // getSession() only reads the locally cached token — it doesn't
        // confirm the underlying user still exists server-side. If it was
        // removed (e.g. a database reset), every write silently fails with
        // a foreign-key violation on gm_user_id, so verify against the
        // server before trusting the cached session.
        const { error: verifyError } = await supabase.auth.getUser();
        if (cancelled) return;
        if (!verifyError) {
          setState({ session: existing.session, loading: false });
          return;
        }
        await supabase.auth.signOut();
        if (cancelled) return;
      }

      const { data, error } = await supabase.auth.signInAnonymously();
      if (cancelled) return;

      if (error) {
        console.error('Anonymous sign-in failed:', error.message);
        setState({ session: null, loading: false });
        return;
      }
      setState({ session: data.session, loading: false });
    }

    bootstrap();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setState((prev) => ({ ...prev, session }));
    });

    return () => {
      cancelled = true;
      subscription.unsubscribe();
    };
  }, []);

  return <AuthContext.Provider value={state}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
