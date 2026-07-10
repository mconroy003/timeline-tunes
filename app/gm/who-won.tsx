import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WhoWonContent } from '@/components/WhoWonContent';
import { useGmActions } from '@/hooks/useGmActions';
import { useSession } from '@/hooks/useSession';
import { useTeams } from '@/hooks/useTeams';
import { getErrorMessage } from '@/lib/errors';
import { computeRecap, type TeamRecap } from '@/lib/statsRecap';

export default function GmWhoWonScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { session, loading: sessionLoading } = useSession(sessionId ?? null);
  const { teams, loading: teamsLoading } = useTeams(sessionId ?? null);
  const { rematch } = useGmActions();

  const [recap, setRecap] = useState<Record<string, TeamRecap>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    computeRecap(sessionId).then(setRecap);
  }, [sessionId]);

  useEffect(() => {
    if (session && session.status !== 'ended') {
      router.replace({ pathname: '/gm/game', params: { sessionId: session.id } });
    }
  }, [session?.status, session?.id]);

  if (!sessionId) return <Redirect href="/gm/setup" />;
  if (sessionLoading || teamsLoading) return null;
  if (!session) return <Redirect href="/gm/setup" />;
  if (session.status !== 'ended') return null;

  const handleRematch = async () => {
    if (pending) return;
    setPending(true);
    setError(null);
    try {
      await rematch({ sessionId: session.id, teams });
      router.replace({ pathname: '/gm/game', params: { sessionId: session.id } });
    } catch (err) {
      console.error('[rematch]', err);
      setError(getErrorMessage(err, 'Could not start a rematch — try again.'));
      setPending(false);
    }
  };

  return (
    <View style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <WhoWonContent
          code={session.code}
          teams={teams}
          winnerTeamId={session.winner_team_id}
          recap={recap}
          errorMessage={error}
          primaryAction={{ label: 'Play again', onPress: handleRematch, disabled: pending }}
          onHome={() => router.replace('/')}
        />
      </SafeAreaView>
    </View>
  );
}
