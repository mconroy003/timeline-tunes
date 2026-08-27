import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StepDots } from '@/components/StepDots';
import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';
import { useGmActions } from '@/hooks/useGmActions';
import { useAuth } from '@/lib/auth';
import { getErrorMessage } from '@/lib/errors';

const MIN_TARGET = 5;
const MAX_TARGET = 20;
const PRESETS = [
  { n: 7, label: 'Quick · 7' },
  { n: 10, label: 'Classic · 10' },
  { n: 15, label: 'Epic · 15' },
];

type WizardTeam = { name: string; colorIndex: number };

export default function GmWinConditionScreen() {
  const {
    teams: teamsParam,
    gmTeamIndex: gmTeamIndexParam,
    screencastMode: screencastModeParam,
    stealEnabled: stealEnabledParam,
  } = useLocalSearchParams<{ teams: string; gmTeamIndex: string; screencastMode: string; stealEnabled: string }>();
  const teams = useMemo<WizardTeam[]>(() => {
    try {
      return JSON.parse(teamsParam ?? '[]');
    } catch {
      return [];
    }
  }, [teamsParam]);
  const gmTeamIndex = gmTeamIndexParam ? Number(gmTeamIndexParam) : null;
  const screencastMode = screencastModeParam === '1';
  const stealEnabled = stealEnabledParam === '1';

  const { loading: authLoading, session: authSession } = useAuth();
  const { createSession } = useGmActions();
  const [target, setTarget] = useState(10);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setClamped = (n: number) => setTarget(Math.max(MIN_TARGET, Math.min(MAX_TARGET, n)));
  const pct = ((target - MIN_TARGET) / (MAX_TARGET - MIN_TARGET)) * 100;
  const mins = Math.round(target * teams.length * 0.75);
  const teamLabel = `${teams.length} team${teams.length === 1 ? '' : 's'}`;

  const start = async () => {
    if (submitting || authLoading || !authSession || teams.length === 0) return;
    setSubmitting(true);
    setError(null);
    try {
      const { sessionId, code } = await createSession(teams, target, gmTeamIndex, screencastMode, stealEnabled);
      router.replace({
        pathname: '/gm/room-ready',
        params: { sessionId, code, teamCount: String(teams.length), target: String(target) },
      });
    } catch (err) {
      console.error('[create-session]', err);
      setError(getErrorMessage(err, 'Could not create the room — try again.'));
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.header}>
          <Pressable style={styles.backButton} onPress={() => router.back()}>
            <Text style={styles.backButtonText}>‹ Back</Text>
          </Pressable>
          <StepDots step={3} />
          <Text style={styles.title}>How long a game?</Text>
          <Text style={styles.subtitle}>First team to build a timeline this long wins.</Text>
        </View>

        <View style={styles.content}>
          <View style={styles.targetBlock}>
            <Text style={styles.targetNumber}>{target}</Text>
            <Text style={styles.targetCaption}>songs to win</Text>
          </View>

          <View style={styles.stepperRow}>
            <Pressable style={styles.stepperButton} onPress={() => setClamped(target - 1)}>
              <Text style={styles.stepperButtonText}>–</Text>
            </Pressable>
            <View style={styles.sliderTrackWrap}>
              <View style={styles.sliderTrack}>
                <View style={[styles.sliderFill, { width: `${pct}%` }]} />
              </View>
              <View style={styles.sliderLabels}>
                <Text style={styles.sliderLabelText}>5</Text>
                <Text style={styles.sliderLabelText}>Quick</Text>
                <Text style={styles.sliderLabelText}>Epic</Text>
                <Text style={styles.sliderLabelText}>20</Text>
              </View>
            </View>
            <Pressable style={styles.stepperButton} onPress={() => setClamped(target + 1)}>
              <Text style={styles.stepperButtonText}>+</Text>
            </Pressable>
          </View>

          <View style={styles.presetsRow}>
            {PRESETS.map((preset) => {
              const active = target === preset.n;
              return (
                <Pressable
                  key={preset.n}
                  style={[styles.presetChip, active && styles.presetChipActive]}
                  onPress={() => setClamped(preset.n)}
                >
                  <Text style={[styles.presetChipText, active && styles.presetChipTextActive]}>{preset.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.estimateCard}>
            <Text style={styles.estimateIcon}>⏱️</Text>
            <View>
              <Text style={styles.estimateTitle}>~{mins} min for {teamLabel}</Text>
              <Text style={styles.estimateSubtitle}>
                {teamLabel} to {target} songs · rough estimate
              </Text>
            </View>
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}
        </View>

        <View style={styles.footer}>
          <Pressable style={styles.startButton} onPress={start} disabled={submitting || authLoading}>
            {submitting || authLoading ? (
              <ActivityIndicator color={SpotlightColors.white} />
            ) : (
              <Text style={styles.startButtonText}>Start game ▶</Text>
            )}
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
    color: SpotlightColors.muted,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 26,
    gap: 26,
  },
  targetBlock: {
    alignItems: 'center',
  },
  targetNumber: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 84,
    lineHeight: 108,
    color: SpotlightColors.danger,
  },
  targetCaption: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 14,
    color: SpotlightColors.muted,
    marginTop: 2,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  stepperButton: {
    width: 54,
    height: 54,
    borderRadius: 27,
    borderWidth: 2,
    borderColor: 'rgba(42,32,24,0.15)',
    backgroundColor: SpotlightColors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperButtonText: {
    fontSize: 26,
    color: SpotlightColors.dark,
  },
  sliderTrackWrap: {
    flex: 1,
  },
  sliderTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(42,32,24,0.1)',
    overflow: 'hidden',
  },
  sliderFill: {
    height: '100%',
    backgroundColor: SpotlightColors.danger,
    borderRadius: 5,
  },
  sliderLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  sliderLabelText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 11,
    color: SpotlightColors.mutedLight,
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 8,
    justifyContent: 'center',
  },
  presetChip: {
    borderWidth: 2,
    borderColor: 'rgba(42,32,24,0.12)',
    backgroundColor: SpotlightColors.white,
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
  },
  presetChipActive: {
    borderColor: SpotlightColors.danger,
    backgroundColor: 'rgba(240,86,58,0.1)',
  },
  presetChipText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 12,
    color: SpotlightColors.dark,
  },
  presetChipTextActive: {
    color: SpotlightColors.danger,
  },
  estimateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: SpotlightColors.white,
    borderRadius: 16,
    padding: 14,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 1,
  },
  estimateIcon: {
    fontSize: 22,
  },
  estimateTitle: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 14,
    color: SpotlightColors.dark,
  },
  estimateSubtitle: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.muted,
  },
  errorText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: SpotlightColors.danger,
    textAlign: 'center',
  },
  footer: {
    padding: 22,
    paddingTop: 12,
  },
  startButton: {
    height: 60,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: SpotlightColors.danger,
    shadowColor: SpotlightColors.danger,
    shadowOpacity: 0.4,
    shadowRadius: 26,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6,
  },
  startButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 19,
    color: SpotlightColors.white,
  },
});
