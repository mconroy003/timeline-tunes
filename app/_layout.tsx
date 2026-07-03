import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { useColorScheme } from 'react-native';

import { GameStateProvider } from '@/lib/game-state';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <GameStateProvider>
        <Stack screenOptions={{ headerShown: false }} />
      </GameStateProvider>
    </ThemeProvider>
  );
}
