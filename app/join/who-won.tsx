import { Redirect, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { WhoWonContent } from '@/components/WhoWonContent';
import { useSession } from '@/hooks/useSession';
import { useTeams } from '@/hooks/useTeams';
import { getClaimedTeamId } from '@/lib/teamClaim';
import { computeRecap, type TeamRecap } from '@/lib/statsRecap';

export default function JoinWhoWonScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const { session, loading: sessionLoading } = useSession(sessionId ?? null);
  const { teams, loading: teamsLoading } = useTeams(sessionId ?? null);

  const [recap, setRecap] = useState<Record<string, TeamRecap>>({});
  const [claimedTeamId, setClaimedTeamId] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId) return;
    computeRecap(sessionId).then(setRecap);
  }, [sessionId]);

  useEffect(() => {
    if (!sessionId) return;
    getClaimedTeamId(sessionId).then(setClaimedTeamId);
  }, [sessionId]);

  // Once the GM starts a rematch, status flips back to 'lobby' — follow them
  // back to the live board rather than staying stuck on this recap.
  useEffect(() => {
    if (session && session.status !== 'ended') {
      router.replace({ pathname: '/join/[code]', params: { code: session.code } });
    }
  }, [session?.status, session?.code]);

  if (!sessionId) return <Redirect href="/" />;
  if (sessionLoading || teamsLoading) return null;
  if (!session) return <Redirect href="/" />;
  if (session.status !== 'ended') return null;

  return (
    <View style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }} edges={['top', 'bottom']}>
        <WhoWonContent
          code={session.code}
          teams={teams}
          winnerTeamId={session.winner_team_id}
          recap={recap}
          youTeamId={claimedTeamId}
          waitingMessage="Waiting for the GM to start a rematch…"
          onHome={() => router.replace('/')}
        />
      </SafeAreaView>
    </View>
  );
}
