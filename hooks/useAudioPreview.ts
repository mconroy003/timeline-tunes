import { useEffect } from 'react';
import { Platform } from 'react-native';
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';

// expo-audio's web player calls the underlying <audio>.play() without
// awaiting or catching its promise, so a play() immediately followed by a
// pause()/teardown (exactly what our best-effort autoplay attempt racing a
// phase change can do) surfaces as an unhandled rejection — a well-known,
// harmless browser quirk (https://goo.gl/LdLk22), not a real error. Filtering
// only this specific message keeps genuine errors visible.
function suppressBenignPlaybackAbortRejection() {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return () => {};
  const handler = (event: PromiseRejectionEvent) => {
    if (typeof event.reason?.message === 'string' && event.reason.message.includes('interrupted by a call to pause')) {
      event.preventDefault();
    }
  };
  window.addEventListener('unhandledrejection', handler);
  return () => window.removeEventListener('unhandledrejection', handler);
}

// `useAudioPlayer` recreates the underlying player whenever `source` changes,
// so passing the round's preview_url straight through gives us "load the new
// song" for free — no manual load/unload bookkeeping needed here.
export function useAudioPreview(previewUrl: string | null) {
  useEffect(() => suppressBenignPlaybackAbortRejection(), []);

  // Without this, iOS mutes preview playback whenever the phone's hardware
  // ring/silent switch is flipped to silent — a party game needs the music
  // to play regardless of that switch's position.
  useEffect(() => {
    setAudioModeAsync({ playsInSilentMode: true });
  }, []);

  const player = useAudioPlayer(previewUrl ?? null);
  const status = useAudioPlayerStatus(player);

  // Distinct from `resume` — this is for a fresh song (autoplay on load) or
  // an explicit Replay tap, both of which should start from the top.
  const restart = () => {
    player.seekTo(0);
    player.play();
  };

  // Resuming after a pause must not seek — `restart`'s seekTo(0) was
  // getting called here too, which made the play/pause toggle in
  // AudioPlayerBar restart the song from 0 instead of continuing from
  // wherever it was paused.
  const resume = () => {
    player.play();
  };

  const pause = () => {
    player.pause();
  };

  return {
    restart,
    resume,
    pause,
    isPlaying: status.playing,
    isLoaded: status.isLoaded,
    didJustFinish: status.didJustFinish,
    // Seconds — back the Now Playing card's time label + progress bar.
    // `duration` is 0 until expo-audio has determined it, same as an
    // unloaded/loading state.
    currentTime: status.currentTime ?? 0,
    duration: status.duration ?? 0,
  };
}
