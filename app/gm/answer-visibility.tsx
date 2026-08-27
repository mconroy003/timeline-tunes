import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StepDots } from '@/components/StepDots';
import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';
import { getTeamColor } from '@/lib/teamColors';

type WizardTeam = { name: string; colorIndex: number };

// Its own step (rather than a checkbox buried in each team card on the
// roster screen) because it was easy to miss there and its consequence —
// answers hidden on the GM's own screen mid-game — only shows up much
// later, well after the moment to notice and fix it has passed.
export default function GmAnswerVisibilityScreen() {
  const { teams: teamsParam } = useLocalSearchParams<{ teams: string }>();
  const teams = useMemo<WizardTeam[]>(() => {
    try {
      return JSON.parse(teamsParam ?? '[]');
    } catch {
      return [];
    }
  }, [teamsParam]);

  const [gmTeamIndex, setGmTeamIndex] = useState<number | null>(null);
  const [screencastMode, setScreencastMode] = useState(false);
  const [stealEnabled, setStealEnabled] = useState(false);

  const toggleGmTeam = (index: number) => {
    setGmTeamIndex((prev) => (prev === index ? null : index));
  };

  const next = () => {
    router.push({
      pathname: '/gm/win-condition',
      params: {
        teams: teamsParam ?? '[]',
        gmTeamIndex: gmTeamIndex === null ? '' : String(gmTeamIndex),
        screencastMode: screencastMode ? '1' : '',
        stealEnabled: stealEnabled ? '1' : '',
      },
    });
  };

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>‹ Back</Text>
          </Pressable>
          <StepDots step={2} />
          <Text style={styles.title}>Are you playing too?</Text>
          <Text style={styles.subtitle}>
            Tap a team only if you&apos;ll also be playing for it — it hides the answer on your screen during your team's
            turn so you can&apos;t peek before you guess. Leave everyone unselected if you&apos;re just hosting.
          </Text>
        </View>

        <ScrollView contentContainerStyle={styles.list}>
          {teams.map((team, index) => {
            const active = gmTeamIndex === index;
            return (
              <Pressable key={index} onPress={() => toggleGmTeam(index)} style={[styles.teamCard, active && styles.teamCardActive]}>
                <View style={[styles.colorDot, { backgroundColor: getTeamColor(team.colorIndex) }]} />
                <Text style={styles.teamName} numberOfLines={1}>
                  {team.name}
                </Text>
                <Text style={[styles.checkbox, active && styles.checkboxActive]}>{active ? '☑' : '☐'}</Text>
              </Pressable>
            );
          })}

          {gmTeamIndex !== null ? (
            <Text style={styles.hint}>
              Song titles/artists will stay hidden on the game screen during {teams[gmTeamIndex]?.name.trim() || 'that team'}
              &apos;s turn, until you tap to reveal after they guess.
            </Text>
          ) : null}

          <View style={styles.divider} />

          <Pressable
            onPress={() => setScreencastMode((prev) => !prev)}
            style={[styles.screencastCard, screencastMode && styles.screencastCardActive]}
          >
            <View style={styles.screencastIconWrap}>
              <Text style={styles.screencastIcon}>📺</Text>
            </View>
            <View style={styles.screencastTextWrap}>
              <Text style={styles.screencastTitle}>Shared screen</Text>
              <Text style={styles.screencastSubtitle}>
                Mirroring to a TV or projector? This hides every team&apos;s answer behind a reveal tap so whoever&apos;s
                guessing can&apos;t read it off the shared screen.
              </Text>
            </View>
            <Text style={[styles.checkbox, screencastMode && styles.checkboxActive]}>{screencastMode ? '☑' : '☐'}</Text>
          </Pressable>

          {teams.length >= 2 ? (
            <Pressable
              onPress={() => setStealEnabled((prev) => !prev)}
              style={[styles.screencastCard, stealEnabled && styles.screencastCardActive]}
            >
              <View style={styles.screencastIconWrap}>
                <Text style={styles.screencastIcon}>🥷</Text>
              </View>
              <View style={styles.screencastTextWrap}>
                <Text style={styles.screencastTitle}>Allow token steals</Text>
                <Text style={styles.screencastSubtitle}>
                  If a team misses the bonus guess, other teams get a shot at stealing that token before the round ends.
                </Text>
              </View>
              <Text style={[styles.checkbox, stealEnabled && styles.checkboxActive]}>{stealEnabled ? '☑' : '☐'}</Text>
            </Pressable>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable style={styles.nextButton} onPress={next}>
            <Text style={styles.nextButtonText}>Next · Game length</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: SpotlightColors.cardBackground,
  },
  safeArea: {
    flex: 1,
    paddingTop: 12,
  },
  header: {
    paddingHorizontal: 22,
    gap: 6,
  },
  backButton: {
    alignSelf: 'flex-start',
    paddingVertical: 4,
  },
  backButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.muted,
  },
  title: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 26,
    lineHeight: 34,
    color: SpotlightColors.dark,
    marginTop: 4,
  },
  subtitle: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    lineHeight: 18,
    color: SpotlightColors.muted,
  },
  list: {
    padding: 22,
    paddingTop: 16,
    gap: 10,
  },
  teamCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: SpotlightColors.white,
    borderRadius: 16,
    padding: 12,
    paddingHorizontal: 14,
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  teamCardActive: {
    borderColor: SpotlightColors.danger,
  },
  colorDot: {
    width: 30,
    height: 30,
    borderRadius: 10,
  },
  teamName: {
    flex: 1,
    minWidth: 0,
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 16,
    color: SpotlightColors.dark,
  },
  checkbox: {
    fontSize: 18,
    color: SpotlightColors.mutedLight,
  },
  checkboxActive: {
    color: SpotlightColors.danger,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(42,32,24,0.1)',
    marginVertical: 4,
  },
  screencastCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: SpotlightColors.white,
    borderRadius: 18,
    padding: 16,
    borderWidth: 2,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  screencastCardActive: {
    borderColor: SpotlightColors.danger,
    backgroundColor: 'rgba(240,86,58,0.06)',
  },
  screencastIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: 'rgba(42,32,24,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  screencastIcon: {
    fontSize: 22,
  },
  screencastTextWrap: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  screencastTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 16,
    color: SpotlightColors.dark,
  },
  screencastSubtitle: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    lineHeight: 17,
    color: SpotlightColors.muted,
  },
  hint: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.muted,
    lineHeight: 18,
  },
  footer: {
    padding: 22,
    paddingTop: 12,
  },
  nextButton: {
    height: 58,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SpotlightColors.dark,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 10 },
    elevation: 6,
  },
  nextButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 18,
    color: SpotlightColors.white,
  },
});
