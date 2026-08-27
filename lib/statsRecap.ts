import { supabase } from '@/lib/supabase';

export type TeamRecap = {
  placementsCorrect: number;
  placementsIncorrect: number;
  tokensEarned: number;
  tradesUsed: number;
};

const emptyRecap = (): TeamRecap => ({ placementsCorrect: 0, placementsIncorrect: 0, tokensEarned: 0, tradesUsed: 0 });

// One query against round_history, grouped client-side by team — the Who
// Won recap needs zero extra bookkeeping during play because every round's
// events are already logged there (§4).
export async function computeRecap(sessionId: string): Promise<Record<string, TeamRecap>> {
  const { data } = await supabase
    .from('round_history')
    .select('team_id, event_type, correct')
    .eq('session_id', sessionId);

  const recap: Record<string, TeamRecap> = {};
  for (const row of data ?? []) {
    const teamRecap = (recap[row.team_id] ??= emptyRecap());
    if (row.event_type === 'placement') {
      if (row.correct) teamRecap.placementsCorrect += 1;
      else teamRecap.placementsIncorrect += 1;
    } else if (row.event_type === 'token_guess' && row.correct) {
      teamRecap.tokensEarned += 1;
    } else if (row.event_type === 'steal' && row.correct) {
      // A successful steal is a token the stealing team earned, same as a
      // token_guess win — teams.tokens already reflects this (judgeSteal),
      // this just keeps the derived recap in agreement with it.
      teamRecap.tokensEarned += 1;
    } else if (row.event_type === 'trade') {
      teamRecap.tradesUsed += 1;
    }
  }
  return recap;
}
