import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import type { TeamRow } from '@/lib/types';

// Fetches once for the initial value, then stays live via a Realtime
// subscription on this session's teams — inserts/updates/deletes on the GM
// device show up here without the player needing to reload (§9 step 5).
export function useTeams(sessionId: string | null) {
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [loading, setLoading] = useState(true);

  const refetch = useCallback(async () => {
    if (!sessionId) {
      setTeams([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    const { data } = await supabase.from('teams').select('*').eq('session_id', sessionId).order('turn_order');
    setTeams(data ?? []);
    setLoading(false);
  }, [sessionId]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  useEffect(() => {
    if (!sessionId) return;

    // See useSession.ts's comment on the same pattern — the random suffix
    // avoids a topic collision when two components both watch this session's
    // teams at once (e.g. game.tsx and edit-team.tsx).
    const channel = supabase
      .channel(`teams:${sessionId}:${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'teams', filter: `session_id=eq.${sessionId}` },
        (payload) => {
          setTeams((prev) => {
            if (payload.eventType === 'INSERT') {
              const inserted = payload.new as TeamRow;
              if (prev.some((team) => team.id === inserted.id)) return prev;
              return [...prev, inserted].sort((a, b) => a.turn_order - b.turn_order);
            }
            if (payload.eventType === 'UPDATE') {
              const updated = payload.new as TeamRow;
              return prev.map((team) => (team.id === updated.id ? updated : team));
            }
            if (payload.eventType === 'DELETE') {
              const deletedId = (payload.old as { id: string }).id;
              return prev.filter((team) => team.id !== deletedId);
            }
            return prev;
          });
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  return { teams, loading, refetch };
}
