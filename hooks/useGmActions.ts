import { useCallback } from 'react';

import { useAuth } from '@/lib/auth';
import { supabase } from '@/lib/supabase';

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

const UNIQUE_VIOLATION = '23505';

// GM-only write operations (§7). Room creation is the only one wired up so
// far — the round-loop actions (placeCard, judgeTokenGuess, advanceTurn)
// land in step 6 once song drawing from the real library is in place.
export function useGmActions() {
  const { session: authSession } = useAuth();

  const createSession = useCallback(
    async (teamNames: string[], targetScore: number): Promise<{ sessionId: string; code: string }> => {
      const gmUserId = authSession?.user.id;
      if (!gmUserId) throw new Error('Not signed in yet — try again in a moment.');

      let sessionId: string | null = null;
      let code = '';
      for (let attempt = 0; attempt < 5 && !sessionId; attempt++) {
        code = generateRoomCode();
        const { data, error } = await supabase
          .from('sessions')
          .insert({ code, gm_user_id: gmUserId, target_score: targetScore, status: 'lobby' })
          .select('id')
          .single();

        if (error) {
          if (error.code === UNIQUE_VIOLATION) continue; // code collision, retry with a new one
          throw error;
        }
        sessionId = data.id;
      }
      if (!sessionId) throw new Error('Could not generate a unique room code — please try again.');

      // order()'s column must be part of select() for a bulk insert's
      // RETURNING — PostgREST otherwise errors with "column does not exist".
      const { data: teamRows, error: teamsError } = await supabase
        .from('teams')
        .insert(teamNames.map((name, index) => ({ session_id: sessionId, name, turn_order: index })))
        .select('id, turn_order')
        .order('turn_order');
      if (teamsError) throw teamsError;

      // First team's turn by default so the turn indicator has something to show.
      await supabase.from('sessions').update({ current_team_id: teamRows[0].id }).eq('id', sessionId);

      return { sessionId, code };
    },
    [authSession]
  );

  return { createSession };
}
