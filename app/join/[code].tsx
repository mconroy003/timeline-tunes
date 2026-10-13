import { Link, router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NowPlayingReadOnly } from '@/components/NowPlayingReadOnly';
import { PlayerResultOverlay } from '@/components/PlayerResultOverlay';
import { StandingsList } from '@/components/StandingsList';
import { TimelineRail } from '@/components/TimelineRail';
import { WaitingDots } from '@/components/WaitingDots';
import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';
import { fetchSessionByCode, useSession } from '@/hooks/useSession';
import { useTeams } from '@/hooks/useTeams';
import { useAuth } from '@/lib/auth';
import { getClaimedTeamId, setClaimedTeamId } from '@/lib/teamClaim';
import { getTeamColor, withAlpha } from '@/lib/teamColors';
import { isSuddenDeath } from '@/lib/timeline';

type Tab = 'live' | 'standings';

// The code -> session id lookup is a one-shot fetch (a wrong or missing code
// gets a "not found" screen, not the board). Once resolved, useSession/
// useTeams take over with live Realtime subscriptions — a write on the GM
// device shows up here without reloading.
export default function JoinScreen() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const { loading: authLoading } = useAuth();
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [lookupDone, setLookupDone] = useState(false);
  const [claimedTeamId, setClaimedTeamIdState] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('live');

  useEffect(() => {
    // Deep-linking straight to /join/CODE on a fresh device races the
    // anonymous sign-in — RLS blocks the sessions read until auth.uid()
    // exists, so looking up before auth completes wrongly lands on "Room
    // not found". Wait for the AuthProvider to finish first.
    if (authLoading) return;
    let cancelled = false;
    setLookupDone(false);
    fetchSessionByCode(code ?? '').then((result) => {
      if (!cancelled) {
        setSessionId(result?.id ?? null);
        setLookupDone(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [code, authLoading]);

  const { session, loading: sessionLoading } = useSession(sessionId);
  const { teams, loading: teamsLoading } = useTeams(sessionId);

  // Purely local personalization ("You are {team}") — see lib/teamClaim.ts.
  useEffect(() => {
    if (!sessionId) return;
    getClaimedTeamId(sessionId).then(setClaimedTeamIdState);
  }, [sessionId]);

  const handleClaimTeam = (teamId: string) => {
    if (!sessionId) return;
    setClaimedTeamIdState(teamId);
    setClaimedTeamId(sessionId, teamId);
  };

  useEffect(() => {
    if (session?.status === 'ended') {
      router.replace({ pathname: '/join/who-won', params: { sessionId: session.id } });
    }
  }, [session?.status, session?.id]);

  if (!lookupDone || sessionLoading) return null;
  if (session?.status === 'ended') return null;

  if (!sessionId || !session) {
    return (
      <View style={styles.notFoundScreen}>
        <SafeAreaView style={styles.notFoundSafeArea}>
          <Text style={styles.notFoundTitle}>Room not found</Text>
          <Text style={styles.notFoundBody}>No active game with code &quot;{code}&quot;. Double-check the code with your GM.</Text>
          <Link href="/">
            <Text style={styles.notFoundLink}>Back to Home</Text>
          </Link>
        </SafeAreaView>
      </View>
    );
  }

  if (teamsLoading) return null;

  const sortedTeams = [...teams].sort((a, b) => a.turn_order - b.turn_order);
  const claimedTeam = teams.find((team) => team.id === claimedTeamId) ?? null;
  const claimedColor = claimedTeam ? getTeamColor(claimedTeam.color_index) : null;

  if (session.status === 'lobby') {
    return (
      <View style={styles.screen}>
        <SafeAreaView style={styles.lobbySafeArea}>
          <View style={styles.lobbyHeader}>
            <Text style={styles.roomLabel}>ROOM {session.code}</Text>
            <Text style={styles.lobbyTitle}>You&apos;re in!</Text>
            {claimedTeam && claimedColor ? (
              <View style={[styles.youPill, { backgroundColor: withAlpha(claimedColor, 0.13) }]}>
                <View style={[styles.youDot, { backgroundColor: claimedColor }]} />
                <Text style={styles.youPillText}>You are {claimedTeam.name}</Text>
              </View>
            ) : null}
          </View>

          <Text style={styles.teamCountLabel}>{teams.length} team{teams.length === 1 ? '' : 's'} joined</Text>

          <ScrollView contentContainerStyle={styles.lobbyList}>
            {sortedTeams.map((team) => {
              const color = getTeamColor(team.color_index);
              const isYou = team.id === claimedTeamId;
              return (
                <Pressable
                  key={team.id}
                  onPress={() => handleClaimTeam(team.id)}
                  style={[
                    styles.lobbyRow,
                    { backgroundColor: isYou ? withAlpha(color, 0.1) : SpotlightColors.white, borderColor: isYou ? withAlpha(color, 0.5) : 'rgba(0,0,0,0.05)', borderWidth: isYou ? 1.5 : 1 },
                  ]}
                >
                  <View style={[styles.lobbyDot, { backgroundColor: color }]} />
                  <Text style={styles.lobbyRowName}>{team.name}</Text>
                  {isYou ? (
                    <View style={[styles.youBadge, { backgroundColor: color }]}>
                      <Text style={styles.youBadgeText}>YOU</Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.waitingRow}>
            <Text style={styles.waitingText}>Waiting for the host to start</Text>
            <WaitingDots />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  // status === 'playing'
  const phase = session.current_round?.phase ?? null;
  const activeTeam = teams.find((team) => team.id === session.current_team_id) ?? null;
  const activeColor = activeTeam ? getTeamColor(activeTeam.color_index) : SpotlightColors.dark;
  const isYourTurn = claimedTeamId !== null && claimedTeamId === session.current_team_id;
  const placementCorrect = session.current_round?.placement_correct ?? false;
  const tokenGuessOutcome = session.current_round?.token_guess_correct ?? null;
  const identitySong =
    session.current_round?.title && session.current_round.artist && session.current_round.release_date
      ? { title: session.current_round.title, artist: session.current_round.artist, releaseDate: session.current_round.release_date }
      : null;
  const suddenDeath = isSuddenDeath(teams, session.target_score);

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.liveSafeArea}>
        <View style={styles.liveHeader}>
          <Text style={styles.roomLabel}>
            ROOM {session.code} · R{session.round}
          </Text>
          {claimedTeam && claimedColor ? (
            <View style={[styles.youPillSmall, { backgroundColor: withAlpha(claimedColor, 0.13) }]}>
              <View style={[styles.youDot, { backgroundColor: claimedColor }]} />
              <Text style={styles.youPillSmallText}>You: {claimedTeam.name}</Text>
            </View>
          ) : null}
        </View>

        {suddenDeath ? (
          <View style={styles.suddenDeathBanner}>
            <Text style={styles.suddenDeathText}>🔥 Sudden death — tied at the target, first to break away wins</Text>
          </View>
        ) : null}

        {tab === 'live' ? (
          <View style={styles.liveTabContent}>
            <View style={[styles.banner, isYourTurn ? { backgroundColor: activeColor } : styles.bannerIdle]}>
              {isYourTurn ? (
                <>
                  <Text style={styles.bannerYourTurnTitle}>🎤 It&apos;s your turn!</Text>
                  <Text style={styles.bannerYourTurnSub}>Listen, then call out where it goes</Text>
                </>
              ) : (
                <>
                  <View style={styles.bannerRow}>
                    <View style={[styles.bannerDot, { backgroundColor: activeColor }]} />
                    <Text style={styles.bannerActiveTitle}>{activeTeam?.name ?? '—'} are guessing</Text>
                  </View>
                  <Text style={styles.bannerActiveSub}>Listen &amp; play along in your head 🎧</Text>
                </>
              )}
            </View>

            {phase === 'awaiting_placement' ? <NowPlayingReadOnly /> : null}

            {/* TimelineRail renders its own "{team}'s timeline · N songs"
                header — no separate label needed here. */}
            {activeTeam ? <TimelineRail team={activeTeam} selectable={false} chosenIndex={null} onSelectSlot={() => {}} /> : null}

            <View style={styles.waitingRow}>
              <Text style={styles.waitingTextMuted}>Waiting for the host</Text>
              <WaitingDots />
            </View>
          </View>
        ) : (
          <StandingsList teams={teams} playingTeamId={session.current_team_id} youTeamId={claimedTeamId} />
        )}

        <View style={styles.bottomNav}>
          <Pressable style={[styles.navButton, tab === 'live' && styles.navButtonActive]} onPress={() => setTab('live')}>
            <Text style={[styles.navButtonText, tab === 'live' && styles.navButtonTextActive]}>🎵 Live</Text>
          </Pressable>
          <Pressable style={[styles.navButton, tab === 'standings' && styles.navButtonActive]} onPress={() => setTab('standings')}>
            <Text style={[styles.navButtonText, tab === 'standings' && styles.navButtonTextActive]}>🏆 Standings</Text>
          </Pressable>
        </View>
      </SafeAreaView>

      <PlayerResultOverlay
        visible={phase === 'awaiting_token_guess' || phase === 'resolved'}
        correct={placementCorrect}
        isYourTeam={isYourTurn}
        activeTeamName={activeTeam?.name ?? ''}
        song={identitySong}
        outcome={tokenGuessOutcome}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: SpotlightColors.cardBackground,
  },
  notFoundScreen: {
    flex: 1,
    backgroundColor: SpotlightColors.cardBackground,
  },
  notFoundSafeArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 24,
  },
  notFoundTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 26,
    lineHeight: 34,
    color: SpotlightColors.dark,
  },
  notFoundBody: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: SpotlightColors.muted,
    textAlign: 'center',
  },
  notFoundLink: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 14,
    color: SpotlightColors.danger,
    marginTop: 6,
  },
  lobbySafeArea: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 26,
  },
  lobbyHeader: {
    alignItems: 'center',
    gap: 4,
  },
  roomLabel: {
    fontFamily: SpotlightFonts.displayBold,
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: SpotlightColors.mutedLight,
  },
  lobbyTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 26,
    lineHeight: 34,
    color: SpotlightColors.dark,
  },
  youPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 999,
    paddingVertical: 7,
    paddingHorizontal: 14,
    marginTop: 8,
  },
  youPillText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 14,
    color: SpotlightColors.dark,
  },
  youDot: {
    width: 13,
    height: 13,
    borderRadius: 7,
  },
  teamCountLabel: {
    fontFamily: SpotlightFonts.displayBold,
    fontSize: 11,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: SpotlightColors.muted,
    marginTop: 20,
    marginBottom: 8,
    marginHorizontal: 4,
  },
  lobbyList: {
    gap: 9,
    paddingBottom: 16,
  },
  lobbyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 14,
    paddingVertical: 13,
    paddingHorizontal: 15,
  },
  lobbyDot: {
    width: 15,
    height: 15,
    borderRadius: 8,
  },
  lobbyRowName: {
    flex: 1,
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.dark,
  },
  youBadge: {
    borderRadius: 999,
    paddingVertical: 3,
    paddingHorizontal: 9,
  },
  youBadgeText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 10,
    color: SpotlightColors.white,
  },
  waitingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  waitingText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 14,
    color: SpotlightColors.muted,
  },
  waitingTextMuted: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.mutedLight,
  },
  liveSafeArea: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 8,
    gap: 10,
  },
  liveHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
  },
  youPillSmall: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderRadius: 999,
    paddingVertical: 5,
    paddingHorizontal: 11,
  },
  youPillSmallText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 12,
    color: SpotlightColors.dark,
  },
  liveTabContent: {
    flex: 1,
    gap: 12,
    paddingHorizontal: 2,
  },
  suddenDeathBanner: {
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginHorizontal: 2,
    backgroundColor: withAlpha(SpotlightColors.amber, 0.3),
  },
  suddenDeathText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 12,
    color: SpotlightColors.dark,
    textAlign: 'center',
  },
  banner: {
    borderRadius: 18,
    padding: 16,
    paddingHorizontal: 18,
  },
  bannerIdle: {
    backgroundColor: SpotlightColors.white,
  },
  bannerYourTurnTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 22,
    lineHeight: 29,
    color: SpotlightColors.white,
  },
  bannerYourTurnSub: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: 'rgba(255,255,255,0.9)',
    marginTop: 2,
  },
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  bannerDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
  },
  bannerActiveTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 19,
    lineHeight: 25,
    color: SpotlightColors.dark,
  },
  bannerActiveSub: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: SpotlightColors.muted,
    marginTop: 2,
  },
  bottomNav: {
    flexDirection: 'row',
    gap: 8,
  },
  navButton: {
    flex: 1,
    height: 50,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SpotlightColors.white,
    borderWidth: 1.5,
    borderColor: 'rgba(0,0,0,0.1)',
  },
  navButtonActive: {
    backgroundColor: SpotlightColors.dark,
    borderWidth: 0,
  },
  navButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 14,
    color: SpotlightColors.muted,
  },
  navButtonTextActive: {
    color: SpotlightColors.white,
  },
});
