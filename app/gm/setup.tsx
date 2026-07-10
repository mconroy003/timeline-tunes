import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { StepDots } from '@/components/StepDots';
import { SpotlightColors, SpotlightFonts } from '@/constants/spotlightTheme';
import { getTeamColor, TEAM_COLOR_PALETTE } from '@/lib/teamColors';

const DEFAULT_NAMES = ['The Vinyls', 'Bass Drop', 'Encore', 'B-Sides', 'Treble Makers', 'Crescendo', 'Sharps', 'The Remixers'];
const MIN_TEAMS = 2;
const MAX_TEAMS = 8;

type WizardTeam = { name: string; colorIndex: number };

export default function GmSetupTeamsScreen() {
  const [teams, setTeams] = useState<WizardTeam[]>([
    { name: DEFAULT_NAMES[0], colorIndex: 0 },
    { name: DEFAULT_NAMES[1], colorIndex: 1 },
  ]);
  const [gmTeamIndex, setGmTeamIndex] = useState<number | null>(null);
  const [screencastMode, setScreencastMode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const renameTeam = (index: number, name: string) => {
    setTeams((prev) => prev.map((t, i) => (i === index ? { ...t, name } : t)));
  };

  const cycleColor = (index: number) => {
    setTeams((prev) => prev.map((t, i) => (i === index ? { ...t, colorIndex: (t.colorIndex + 1) % TEAM_COLOR_PALETTE.length } : t)));
  };

  const addTeam = () => {
    setTeams((prev) => {
      if (prev.length >= MAX_TEAMS) return prev;
      const usedColors = new Set(prev.map((t) => t.colorIndex));
      let colorIndex = 0;
      for (let i = 0; i < TEAM_COLOR_PALETTE.length; i++) {
        if (!usedColors.has(i)) {
          colorIndex = i;
          break;
        }
      }
      const name = DEFAULT_NAMES[prev.length] ?? `Team ${prev.length + 1}`;
      return [...prev, { name, colorIndex }];
    });
  };

  const removeTeam = (index: number) => {
    setTeams((prev) => (prev.length <= MIN_TEAMS ? prev : prev.filter((_, i) => i !== index)));
    setGmTeamIndex((prev) => {
      if (prev === null) return null;
      if (prev === index) return null;
      return prev > index ? prev - 1 : prev;
    });
  };

  const toggleGmTeam = (index: number) => {
    setGmTeamIndex((prev) => (prev === index ? null : index));
  };

  const next = () => {
    const validNames = teams.map((t) => t.name.trim()).filter(Boolean);
    if (validNames.length < MIN_TEAMS) {
      setError(`Add at least ${MIN_TEAMS} team names.`);
      return;
    }
    setError(null);
    router.push({
      pathname: '/gm/win-condition',
      params: {
        teams: JSON.stringify(teams.map((t) => ({ name: t.name.trim(), colorIndex: t.colorIndex }))),
        gmTeamIndex: gmTeamIndex === null ? '' : String(gmTeamIndex),
        screencastMode: screencastMode ? '1' : '',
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
          <StepDots step={1} />
          <Text style={styles.title}>Who&apos;s playing?</Text>
          <Text style={styles.subtitle}>Add 2-8 teams. Tap a name to rename, tap the dot to recolor.</Text>
          <Text style={styles.tip}>
            💡 Check &quot;My team&quot; only if you&apos;ll also be playing for that team — it hides the answer on
            your screen during their turn so you can&apos;t peek before they guess. Leave every box unchecked if
            you&apos;re just hosting.
          </Text>
        </View>

        <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0}>
          <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
            {teams.map((team, index) => (
              <View key={index} style={styles.teamCard}>
                <View style={styles.teamRow}>
                  <Pressable style={[styles.colorDot, { backgroundColor: getTeamColor(team.colorIndex) }]} onPress={() => cycleColor(index)} />
                  <TextInput
                    value={team.name}
                    onChangeText={(text) => renameTeam(index, text)}
                    maxLength={18}
                    style={styles.nameInput}
                    placeholderTextColor={SpotlightColors.mutedLight}
                  />
                  {teams.length > MIN_TEAMS ? (
                    <Pressable style={styles.removeButton} onPress={() => removeTeam(index)}>
                      <Text style={styles.removeButtonText}>✕</Text>
                    </Pressable>
                  ) : null}
                </View>
                <Pressable onPress={() => toggleGmTeam(index)} style={styles.gmToggle}>
                  <Text style={[styles.gmToggleText, gmTeamIndex === index && styles.gmToggleTextActive]}>
                    {gmTeamIndex === index ? '☑' : '☐'} My team
                  </Text>
                </Pressable>
              </View>
            ))}

            {teams.length < MAX_TEAMS ? (
              <Pressable onPress={addTeam} style={styles.addButton}>
                <Text style={styles.addButtonText}>+ Add team</Text>
              </Pressable>
            ) : null}

            {gmTeamIndex !== null ? (
              <Text style={styles.hint}>
                Song titles/artists will stay hidden on the game screen during {teams[gmTeamIndex]?.name.trim() || 'that team'}
                &apos;s turn, until you tap to reveal after they guess.
              </Text>
            ) : null}

            <Pressable onPress={() => setScreencastMode((prev) => !prev)} style={styles.screencastToggle}>
              <Text style={[styles.gmToggleText, screencastMode && styles.gmToggleTextActive]}>
                {screencastMode ? '☑' : '☐'} Hide all answers - Shared Screen
              </Text>
            </Pressable>
            <Text style={styles.hint}>
              Check this if you&apos;re mirroring your device to a TV or projector everyone can see. It hides the
              answer behind a reveal tap for every team&apos;s turn (not just &quot;My team&quot; above), so whoever&apos;s
              guessing can&apos;t read it off the shared screen.
            </Text>

            {error ? <Text style={styles.errorText}>{error}</Text> : null}
          </ScrollView>
        </KeyboardAvoidingView>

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
  flex: {
    flex: 1,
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
  tip: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.muted,
    lineHeight: 17,
    marginTop: 4,
  },
  list: {
    padding: 22,
    paddingTop: 16,
    gap: 10,
  },
  teamCard: {
    backgroundColor: SpotlightColors.white,
    borderRadius: 16,
    padding: 12,
    paddingHorizontal: 14,
    gap: 6,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 3 },
    elevation: 1,
  },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  colorDot: {
    width: 34,
    height: 34,
    borderRadius: 11,
  },
  nameInput: {
    flex: 1,
    minWidth: 0,
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 16,
    color: SpotlightColors.dark,
    paddingVertical: 4,
  },
  removeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(42,32,24,0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeButtonText: {
    fontSize: 15,
    color: SpotlightColors.muted,
  },
  gmToggle: {
    alignSelf: 'flex-start',
    paddingLeft: 46,
  },
  gmToggleText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.mutedLight,
  },
  gmToggleTextActive: {
    color: SpotlightColors.danger,
    fontFamily: SpotlightFonts.displayExtraBold,
  },
  screencastToggle: {
    alignSelf: 'flex-start',
    marginTop: 4,
  },
  addButton: {
    width: '100%',
    paddingVertical: 15,
    borderRadius: 16,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: 'rgba(42,32,24,0.18)',
    alignItems: 'center',
  },
  addButtonText: {
    fontFamily: SpotlightFonts.displayExtraBold,
    fontSize: 15,
    color: SpotlightColors.muted,
  },
  hint: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 12,
    color: SpotlightColors.muted,
    lineHeight: 18,
  },
  errorText: {
    fontFamily: SpotlightFonts.bodyBold,
    fontSize: 13,
    color: SpotlightColors.danger,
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
