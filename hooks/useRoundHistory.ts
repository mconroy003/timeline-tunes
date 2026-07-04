import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';

const FEED_LIMIT = 8;

// Backs the player-screen "recent activity" feed (feedback_001 item 12).
// Deliberately doesn't select `song_id` — the feed only ever needs
// `team_id`/`event_type`/`correct` to build a friendly sentence, and never
// needs to resolve a song's identity (players can't read `song_library`
// anyway, per §4).
export type RoundHistoryRow = {
  id: string;
  team_id: string;
  event_type: 'placement' | 'token_guess' | 'trade' | 'edit';
  correct: boolean | null;
  created_at: string;
};

export function useRoundHistory(sessionId: string | null) {
  const [rows, setRows] = useState<RoundHistoryRow[]>([]);

  const refetch = useCallback(async () => {
    if (!sessionId) {
      setRows([]);
      return;
    }
    const { data } = await supabase
      .from('round_history')
      .select('id, team_id, event_type, correct, created_at')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: false })
      .limit(FEED_LIMIT);
    setRows(data ?? []);
  }, [sessionId]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  useEffect(() => {
    if (!sessionId) return;

    // See useSession.ts's comment on the same pattern — the random suffix
    // avoids a topic collision when this hook is subscribed from more than
    // one mounted screen at once.
    const channel = supabase
      .channel(`round_history:${sessionId}:${Math.random().toString(36).slice(2)}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'round_history', filter: `session_id=eq.${sessionId}` },
        (payload) => {
          const inserted = payload.new as RoundHistoryRow;
          setRows((prev) => [inserted, ...prev].slice(0, FEED_LIMIT));
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [sessionId]);

  return { rows };
}
