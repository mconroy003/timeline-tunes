// Shared constants for the "Spotlight Stage" GM screen redesign — kept
// separate from constants/theme.ts (the app's original light/dark theme
// system) since the rest of the app (join screen, edit/setup screens) still
// uses that one; this is scoped to the new design's own visual language.

export const SpotlightColors = {
  background: '#E9E5DC',
  cardBackground: '#FBF3E4',
  dark: '#2A2018',
  muted: '#8A7B66',
  mutedLight: '#B0A28C',
  white: '#FFFFFF',
  amber: '#F5B301',
  success: '#2FB8A6',
  danger: '#F0563A',
} as const;

// Font family names as registered by @expo-google-fonts/baloo-2 and
// @expo-google-fonts/nunito-sans's useFonts() — must match exactly.
export const SpotlightFonts = {
  displayMedium: 'Baloo2_500Medium',
  displaySemiBold: 'Baloo2_600SemiBold',
  displayBold: 'Baloo2_700Bold',
  displayExtraBold: 'Baloo2_800ExtraBold',
  bodyRegular: 'NunitoSans_400Regular',
  bodySemiBold: 'NunitoSans_600SemiBold',
  bodyBold: 'NunitoSans_700Bold',
  bodyExtraBold: 'NunitoSans_800ExtraBold',
} as const;
