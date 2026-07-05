import AsyncStorage from '@react-native-async-storage/async-storage';

// A player's "I am this team" pick is purely local personalization (the
// "You are {team}" / "You: {team}" labels and the your-turn banner) — read
// -only screen, nothing exclusive happens from it, so there's no backend
// concept or RLS involved. Keyed per session since the same device may
// join different rooms across game nights.
function storageKey(sessionId: string): string {
  return `timeline-tunes:claimed-team:${sessionId}`;
}

export async function getClaimedTeamId(sessionId: string): Promise<string | null> {
  return AsyncStorage.getItem(storageKey(sessionId));
}

export async function setClaimedTeamId(sessionId: string, teamId: string): Promise<void> {
  await AsyncStorage.setItem(storageKey(sessionId), teamId);
}
