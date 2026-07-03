import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import type { SessionRow } from '@/lib/types';

// Fetches once for the initial value, then stays live via a Realtime
// subscription on this one row — a write on the GM device shows up here
// without the player needing to reload (§9 step 5). `sessionId` is null
// while the caller doesn't know it yet (e.g. before room creation completes).
export function useSession(sessionId: string | null) {
  const [session, setSession] = useState<SessionRow | null>(null);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(async () => {
    if (!sessionId) {
      setSession(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase.from('sessions').select('*').eq('id', sessionId).maybeSingle();
    setSession(data);
    setLoading(false);
  }, [sessionId]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  useEffect(() => {
    if (!sessionId) return;

    // Topic includes a random suffix — reusing a bare `sessions:${sessionId}`
    // topic breaks when two components (e.g. game.tsx and edit-team.tsx)
    // both call this hook for the same session and are briefly mounted
    // together, since the Supabase client treats identical topics as the
    // same channel and throws on a second `subscribe()`.
    const channel = supabase
      .channel(`sessions:${sessionId}:${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'sessions', filter: `id=eq.${sessionId}` },
        (payload) => setSession(payload.new as SessionRow)
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  return { session, loading, refetch };
}

// One-off lookup for the join-by-code flow — not a hook, since the caller
// needs to await a single result before deciding whether to show the board
// or a "room not found" screen. Once resolved, the caller should switch to
// useSession(id) for live updates.
export async function fetchSessionByCode(code: string): Promise<SessionRow | null> {
  const { data } = await supabase.from('sessions').select('*').eq('code', code.toUpperCase()).maybeSingle();
  return data;
}
